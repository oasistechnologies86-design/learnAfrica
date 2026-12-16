"""
database.py — Database connection and table creation.

Supports TWO databases:
  • Neon Postgres  (production)  — when DATABASE_URL starts with 'postgres'
  • SQLite         (development) — when DATABASE_URL is empty

Both are accessed through the same get_db() interface so ALL routes work
identically regardless of which database is being used.
"""
import os, re, hashlib
import sqlite3 as _sq
from flask import g, current_app, has_app_context

# Process-local schema safety-net cache. The production worker uses one database
# per process; cache successful checks so request handlers do not repeatedly
# query information_schema for columns that have already been verified.
_SCHEMA_COLUMN_CACHE = set()
_TRANSACTION_TABLES_READY = set()


def _schema_cache_scope(is_pg):
    if has_app_context():
        if is_pg:
            dsn = str(current_app.config.get('DATABASE_URL') or os.environ.get('DATABASE_URL', ''))
            identity = hashlib.sha256(dsn.encode('utf-8')).hexdigest() if dsn else 'default-postgres'
            return ('postgres', identity)
        return ('sqlite', str(current_app.config.get('DATABASE') or os.environ.get('DATABASE_PATH', 'default-sqlite')))
    if is_pg:
        dsn = str(os.environ.get('DATABASE_URL', ''))
        identity = hashlib.sha256(dsn.encode('utf-8')).hexdigest() if dsn else 'default-postgres'
        return ('postgres', identity)
    return ('sqlite', str(os.environ.get('DATABASE_PATH', 'default-sqlite')))

# ── Row class ─────────────────────────────────────────────────────────────────
class _Row(dict):
    """
    A dict that also allows attribute-style access.
    row['name']  and  row.name  both work.
    This makes Postgres rows behave like SQLite rows everywhere in the code.
    """
    def __getattr__(self, name):
        try:
            return self[name]
        except KeyError:
            raise AttributeError(name)


# ── Postgres cursor wrapper ───────────────────────────────────────────────────
class _PgResult:
    """Holds ALL rows from a Postgres query immediately after execution."""
    def __init__(self, cur):
        self._cols = []
        self._rows = []
        if cur.description:
            self._cols = [d[0] for d in cur.description]
            self._rows = cur.fetchall()  # fetch everything immediately
        # rowcount for affected rows (INSERT/UPDATE/DELETE)
        self._rowcount = cur.rowcount if hasattr(cur, 'rowcount') else 0

    def fetchone(self):
        if not self._rows:
            return None
        return _Row(zip(self._cols, self._rows[0]))

    def fetchall(self):
        return [_Row(zip(self._cols, r)) for r in self._rows]

    def __iter__(self):
        for row in self._rows:
            yield _Row(zip(self._cols, row))

    @property
    def lastrowid(self):
        # For compatibility - not used with Postgres UUID PKs
        return None


class _PgCursor:
    """
    Wraps a psycopg2 connection to look exactly like a sqlite3.Connection.
    Creates a FRESH cursor for every execute() call so nested queries work correctly.
    This is critical — Postgres cursors cannot be reused across nested iterations.
    """
    def __init__(self, conn):
        self._conn = conn
        self._last_result = None

    # ── SQL translation ───────────────────────────────────────────────────────
    def _adapt(self, sql, params=None):
        """Translate SQLite-dialect SQL to Postgres-dialect SQL automatically."""
        adapted = sql.replace('?', '%s')
        # Preserve normal INSERT constraint errors. Only SQLite OR IGNORE
        # should suppress conflicts; blanket suppression can hide bad writes.
        is_ignore = bool(re.match(r'\s*INSERT\s+OR\s+IGNORE\s+INTO', adapted, re.IGNORECASE))
        is_replace = bool(re.match(r'\s*INSERT\s+OR\s+REPLACE\s+INTO', adapted, re.IGNORECASE))
        if is_replace:
            raise ValueError('INSERT OR REPLACE is unsupported by the PostgreSQL adapter; use an explicit upsert.')
        if is_ignore:
            adapted = re.sub(r'INSERT\s+OR\s+IGNORE\s+INTO', 'INSERT INTO', adapted, count=1, flags=re.IGNORECASE)
            if 'ON CONFLICT' not in adapted.upper():
                adapted = adapted.rstrip().rstrip(';') + ' ON CONFLICT DO NOTHING'
        # strftime → EXTRACT
        adapted = re.sub(
            r"strftime\('%m',\s*(\w+)\)",
            r'EXTRACT(MONTH FROM \1)::int',
            adapted
        )
        adapted = re.sub(
            r"strftime\('%Y',\s*(\w+)\)",
            r'EXTRACT(YEAR FROM \1)::int',
            adapted
        )
        # DATE('now') → CURRENT_DATE
        adapted = re.sub(r"DATE\('now'\)", 'CURRENT_DATE', adapted, flags=re.IGNORECASE)
        adapted = re.sub(r'DATE\("now"\)', 'CURRENT_DATE', adapted, flags=re.IGNORECASE)
        return adapted, params

    # ── Core methods ──────────────────────────────────────────────────────────
    def execute(self, sql, params=None):
        """Execute a query using a fresh cursor — safe for nested queries."""
        sql, params = self._adapt(sql, params)
        cur = self._conn.cursor()
        try:
            cur.execute(sql, params or ())
            self._last_result = _PgResult(cur)
            cur.close()
            return self._last_result
        except Exception as e:
            cur.close()
            # Rollback so the connection is usable again for subsequent queries
            try:
                self._conn.rollback()
            except Exception:
                pass
            raise  # re-raise so Flask's error handler catches it and returns JSON

    def executemany(self, sql, seq):
        sql, _ = self._adapt(sql)
        cur = self._conn.cursor()
        try:
            cur.executemany(sql, seq)
            cur.close()
        except Exception as e:
            cur.close()
            try:
                self._conn.rollback()
            except Exception:
                pass
            raise

    def commit(self):
        try:
            self._conn.commit()
        except Exception as e:
            try:
                self._conn.rollback()
            except Exception:
                pass
            raise

    def rollback(self):
        try:
            self._conn.rollback()
        except Exception:
            pass

    def close(self):
        pass  # individual cursors are closed after each execute

    def fetchone(self):
        return self._last_result.fetchone() if self._last_result else None

    def fetchall(self):
        return self._last_result.fetchall() if self._last_result else []

    def __iter__(self):
        return iter(self._last_result) if self._last_result else iter([])

    @property
    def lastrowid(self):
        return self._last_result.lastrowid if self._last_result else None


# ── SQLite adapter (development) ──────────────────────────────────────────────
class _SQLiteAdapter:
    """Wraps sqlite3 connection to match our interface."""
    def __init__(self, conn):
        self._c = conn

    def execute(self, sql, p=None):
        return self._c.execute(sql, p) if p is not None else self._c.execute(sql)

    def executemany(self, sql, seq):
        return self._c.executemany(sql, seq)

    def fetchone(self):
        return self._c.fetchone()

    def fetchall(self):
        return self._c.fetchall()

    def commit(self):
        self._c.commit()

    def close(self):
        self._c.close()

    def __getattr__(self, name):
        return getattr(self._c, name)


# ── Connection factory ────────────────────────────────────────────────────────
def get_db():
    """
    Return the database connection for the current request.
    Creates a new connection if one doesn't exist yet.
    The connection is stored on Flask's g object and closed automatically
    at the end of each request by close_db().
    """
    from flask import current_app
    db = getattr(g, '_db', None)
    if db is None:
        if current_app.config.get('USE_POSTGRES'):
            import psycopg2
            conn = psycopg2.connect(current_app.config['DATABASE_URL'])
            conn.autocommit = False
            g._db = _PgCursor(conn)
        else:
            conn = _sq.connect(current_app.config['DATABASE'])
            conn.row_factory = _sq.Row
            conn.execute("PRAGMA foreign_keys = ON")
            g._db = _SQLiteAdapter(conn)
    return g._db


def close_db(e=None):
    """Close the database connection at the end of the request."""
    db = getattr(g, '_db', None)
    if db:
        try:
            db.commit()
        except Exception:
            # Rollback if commit fails (e.g. transaction in failed state)
            try:
                if hasattr(db, '_conn'):
                    db._conn.rollback()
            except Exception:
                pass
        try:
            if hasattr(db, '_conn'):
                db._conn.close()
            elif hasattr(db, '_c'):
                db._c.close()
        except Exception:
            pass


def ensure_column(db, table, column, sql_type):
    """Ensure a column exists, caching successful checks for this DB/process."""
    try:
        is_pg = (
            bool(current_app.config.get('USE_POSTGRES'))
            if has_app_context() else bool(os.environ.get('DATABASE_URL'))
        )
        cache_key = (_schema_cache_scope(is_pg), str(table), str(column))
        if cache_key in _SCHEMA_COLUMN_CACHE:
            return True

        if is_pg:
            r = db.execute(
                "SELECT 1 FROM information_schema.columns WHERE table_name=? AND column_name=?",
                (table, column)
            ).fetchone()
            if r:
                _SCHEMA_COLUMN_CACHE.add(cache_key)
                return True
        else:
            cols = [row[1] for row in db.execute(f"PRAGMA table_info({table})").fetchall()]
            if column in cols:
                _SCHEMA_COLUMN_CACHE.add(cache_key)
                return True

        # Add a missing column, then cache only after the DDL commits.
        db.execute(f'ALTER TABLE {table} ADD COLUMN {column} {sql_type}')
        db.commit()
        _SCHEMA_COLUMN_CACHE.add(cache_key)
        return True
    except Exception:
        # Best-effort — rollback and report False so callers can decide.
        try:
            if hasattr(db, '_conn'):
                db._conn.rollback()
        except Exception:
            pass
        return False


def ensure_transactions_table(db):
    """Ensure the transactions + time_tracking tables AND every needed column exist.
    Safety net for prod DBs where migrations didn't run all the way through."""
    is_pg = (
        bool(current_app.config.get('USE_POSTGRES'))
        if has_app_context() else bool(os.environ.get('DATABASE_URL'))
    )
    cache_scope = _schema_cache_scope(is_pg)
    if cache_scope not in _TRANSACTION_TABLES_READY:
        try:
            # Create tables once per process after a successful verification.
            db.execute("""CREATE TABLE IF NOT EXISTS transactions (
                id TEXT PRIMARY KEY,
                receipt_id TEXT UNIQUE NOT NULL,
                type TEXT NOT NULL DEFAULT 'purchase',
                user_id TEXT,
                user_name TEXT,
                user_email TEXT,
                course_id TEXT,
                course_title TEXT,
                instructor_id TEXT,
                amount REAL NOT NULL DEFAULT 0,
                currency TEXT DEFAULT 'GHS',
                instructor_share REAL DEFAULT 0,
                platform_share REAL DEFAULT 0,
                status TEXT NOT NULL DEFAULT 'pending',
                provider TEXT DEFAULT 'stub',
                provider_ref TEXT,
                payment_method TEXT,
                payment_details TEXT,
                deleted_by_user INTEGER DEFAULT 0,
                notes TEXT,
                payout_status TEXT DEFAULT 'pending',
                payout_transaction_id TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )""")
            db.execute("""CREATE TABLE IF NOT EXISTS time_tracking (
                user_id TEXT NOT NULL,
                course_id TEXT NOT NULL,
                total_seconds INTEGER NOT NULL DEFAULT 0,
                last_seen TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (user_id, course_id)
            )""")
            # Manual payout requests. Used while the Paystack account is a Starter
            # Business (which cannot use Paystack Transfers): the instructor taps
            # "Request payment", an admin marks it sent after paying from their own
            # account, and the earnings are marked paid.
            db.execute("""CREATE TABLE IF NOT EXISTS statement_requests (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                start_date TEXT,
                end_date TEXT,
                status TEXT NOT NULL DEFAULT 'pending',
                admin_note TEXT,
                requested_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                reviewed_at TIMESTAMP,
                reviewed_by TEXT,
                statement_no TEXT
            )""")
            db.execute("CREATE INDEX IF NOT EXISTS idx_statement_requests_user ON statement_requests(user_id, requested_at)")
            db.execute("CREATE INDEX IF NOT EXISTS idx_statement_requests_status ON statement_requests(status, requested_at)")
            db.execute("""CREATE TABLE IF NOT EXISTS payout_requests (
                id TEXT PRIMARY KEY,
                instructor_id TEXT NOT NULL,
                amount REAL NOT NULL DEFAULT 0,
                currency TEXT DEFAULT 'GHS',
                status TEXT NOT NULL DEFAULT 'requested',
                method TEXT,
                details TEXT,
                requested_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                processed_at TIMESTAMP,
                processed_by TEXT,
                reference TEXT,
                admin_note TEXT
            )""")
            db.execute("""CREATE TABLE IF NOT EXISTS instructor_revenue_splits (
                instructor_id TEXT PRIMARY KEY,
                instructor_share REAL NOT NULL,
                admin_share REAL NOT NULL,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_by TEXT
            )""")
            db.commit()
            _TRANSACTION_TABLES_READY.add(cache_scope)
        except Exception:
            try:
                if hasattr(db, '_conn'): db._conn.rollback()
            except Exception: pass

    # Successful ensure_column checks are cached, so these compatibility
    # guards become zero-query no-ops after the first successful check.
    # `ensure_column` is idempotent — safe to call every time.
    for col, sql_type in [
        ('type',                  "TEXT NOT NULL DEFAULT 'purchase'"),
        ('user_email',            'TEXT'),
        ('course_title',          'TEXT'),
        ('instructor_id',         'TEXT'),
        ('currency',              "TEXT DEFAULT 'GHS'"),
        ('instructor_share',      'REAL DEFAULT 0'),
        ('platform_share',        'REAL DEFAULT 0'),
        ('provider',              "TEXT DEFAULT 'stub'"),
        ('provider_ref',          'TEXT'),
        ('payment_method',        'TEXT'),
        ('payment_details',       'TEXT'),
        ('deleted_by_user',       'INTEGER DEFAULT 0'),
        ('notes',                 'TEXT'),
        ('payout_status',         "TEXT DEFAULT 'pending'"),
        ('payout_transaction_id', 'TEXT'),
        ('coupon_code',           'TEXT'),
        ('discount_applied',      'REAL DEFAULT 0'),
        ('original_amount',       'REAL'),
        # Additive: itemised course lines (JSON) for statements that cover
        # more than one course, and a human-readable statement number.
        # NULL on existing rows — nothing is backfilled or invented.
        ('line_items',            'TEXT'),
        ('statement_no',          'TEXT'),
    ]:
        ensure_column(db, 'transactions', col, sql_type)
    ensure_column(db, 'statement_requests', 'statement_data', 'TEXT')
    ensure_column(db, 'statement_requests', 'payment_transaction_id', 'TEXT')
    ensure_column(db, 'statement_requests', 'fee_amount', 'REAL DEFAULT 0')
    ensure_column(db, 'statement_requests', 'fee_currency', "TEXT DEFAULT 'GHS'")
    ensure_column(db, 'statement_requests', 'fee_paid_at', 'TIMESTAMP')
    ensure_column(db, 'statement_requests', 'email_status', "TEXT DEFAULT 'not_sent'")
    ensure_column(db, 'statement_requests', 'email_sent_at', 'TIMESTAMP')
    ensure_column(db, 'statement_requests', 'email_error', 'TEXT')
    ensure_column(db, 'statement_requests', 'email_attempts', 'INTEGER DEFAULT 0')
    # user_enrollments — used at checkout for auto-enroll
    for col, sql_type in [
        ('progress',    'INTEGER DEFAULT 0'),
        ('enrolled_at', 'TIMESTAMP DEFAULT CURRENT_TIMESTAMP'),
        ('completed_at','TIMESTAMP'),
        ('expires_at',  'TIMESTAMP'),
    ]:
        ensure_column(db, 'user_enrollments', col, sql_type)
    # issued_certificates — needed for the certificate name-editing feature
    # (existing production rows won't have these columns until this migration runs)
    for col, sql_type in [
        ('certificate_name',  'TEXT'),
        ('name_change_count', 'INTEGER DEFAULT 0'),
    ]:
        ensure_column(db, 'issued_certificates', col, sql_type)
    # issued_badges — same name-editing feature, mirrored for badges
    for col, sql_type in [
        ('badge_name',        'TEXT'),
        ('name_change_count', 'INTEGER DEFAULT 0'),
    ]:
        ensure_column(db, 'issued_badges', col, sql_type)
    return True


# ── Table definitions ─────────────────────────────────────────────────────────
# Each string is a CREATE TABLE IF NOT EXISTS statement.
# Written in Postgres syntax — SQLite auto-adapts SERIAL → INTEGER PRIMARY KEY AUTOINCREMENT.
TABLES = [
    """CREATE TABLE IF NOT EXISTS account_deletion_events (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        user_name TEXT,
        user_email TEXT,
        user_role TEXT,
        instructor_status TEXT,
        event_type TEXT NOT NULL DEFAULT 'deleted',
        actor_user_id TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )""",
    """CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT DEFAULT 'student',
        avatar TEXT,
        phone TEXT,
        bio TEXT,
        location TEXT,
        website TEXT,
        instructor_title TEXT,
        instructor_field TEXT,
        instructor_status TEXT DEFAULT 'none',
        is_active INTEGER DEFAULT 1,
        token_version INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )""",
    """CREATE TABLE IF NOT EXISTS user_stats (
        user_id TEXT PRIMARY KEY,
        lessons_completed INTEGER DEFAULT 0,
        courses_completed INTEGER DEFAULT 0,
        perfect_quizzes INTEGER DEFAULT 0,
        streak INTEGER DEFAULT 0,
        is_profile_complete INTEGER DEFAULT 0,
        last_activity DATE,
        total_earnings REAL DEFAULT 0,
        average_rating REAL DEFAULT 0
    )""",
    """CREATE TABLE IF NOT EXISTS user_badges (
        id SERIAL PRIMARY KEY,
        user_id TEXT NOT NULL,
        badge_key TEXT NOT NULL,
        earned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, badge_key)
    )""",
    """CREATE TABLE IF NOT EXISTS user_notifications (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        type TEXT NOT NULL,
        title TEXT NOT NULL,
        message TEXT,
        data TEXT,
        read BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )""",
    """CREATE TABLE IF NOT EXISTS courses (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT,
        instructor_id TEXT NOT NULL,
        instructor_name TEXT NOT NULL,
        instructor_avatar TEXT,
        category TEXT,
        difficulty TEXT DEFAULT 'Beginner',
        duration TEXT,
        duration_weeks INTEGER DEFAULT 0,
        price REAL DEFAULT 0,
        is_free INTEGER DEFAULT 1,
        has_certificate INTEGER DEFAULT 0,
        has_lifetime_access INTEGER DEFAULT 1,
        has_resources INTEGER DEFAULT 0,
        thumbnail TEXT,
        rating REAL DEFAULT 4.5,
        num_reviews INTEGER DEFAULT 0,
        enrollments INTEGER DEFAULT 0,
        is_published INTEGER DEFAULT 1,
        is_visible INTEGER DEFAULT 1,
        visibility_updated_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )""",
    """CREATE TABLE IF NOT EXISTS course_tags (
        id SERIAL PRIMARY KEY,
        course_id TEXT NOT NULL,
        tag TEXT NOT NULL
    )""",
    """CREATE TABLE IF NOT EXISTS course_outcomes (
        id SERIAL PRIMARY KEY,
        course_id TEXT NOT NULL,
        outcome TEXT NOT NULL
    )""",
    """CREATE TABLE IF NOT EXISTS course_perks (
        course_id TEXT PRIMARY KEY,
        has_certificate INTEGER DEFAULT 0,
        lifetime_access INTEGER DEFAULT 1,
        has_resources INTEGER DEFAULT 0
    )""",
    """CREATE TABLE IF NOT EXISTS curriculum_sections (
        id TEXT PRIMARY KEY,
        course_id TEXT NOT NULL,
        title TEXT NOT NULL,
        "order" INTEGER DEFAULT 0
    )""",
    """CREATE TABLE IF NOT EXISTS lessons (
        id TEXT PRIMARY KEY,
        course_id TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        duration TEXT,
        video_url TEXT,
        video_file TEXT,
        content TEXT,
        "order" INTEGER DEFAULT 0,
        type TEXT DEFAULT 'video',
        is_final INTEGER DEFAULT 0
    )""",
    """CREATE TABLE IF NOT EXISTS lesson_resources (
        id TEXT PRIMARY KEY,
        lesson_id TEXT NOT NULL,
        title TEXT NOT NULL,
        url TEXT NOT NULL,
        type TEXT,
        file_name TEXT
    )""",
    """CREATE TABLE IF NOT EXISTS course_resources (
        id TEXT PRIMARY KEY,
        course_id TEXT NOT NULL,
        title TEXT NOT NULL,
        url TEXT NOT NULL,
        file_type TEXT,
        file_size TEXT
    )""",
    """CREATE TABLE IF NOT EXISTS section_lessons (
        section_id TEXT NOT NULL,
        lesson_id TEXT NOT NULL,
        "order" INTEGER DEFAULT 0,
        PRIMARY KEY (section_id, lesson_id)
    )""",
    """CREATE TABLE IF NOT EXISTS quizzes (
        id TEXT PRIMARY KEY,
        course_id TEXT NOT NULL,
        lesson_id TEXT,
        title TEXT NOT NULL,
        duration TEXT DEFAULT 'No limit',
        max_attempts INTEGER DEFAULT 0,
        pass_score INTEGER DEFAULT 70
    )""",
    """CREATE TABLE IF NOT EXISTS quiz_questions (
        id TEXT PRIMARY KEY,
        quiz_id TEXT NOT NULL,
        question_text TEXT NOT NULL,
        options TEXT,
        correct_answer INTEGER DEFAULT 0,
        question_type TEXT DEFAULT 'mcq',
        "order" INTEGER DEFAULT 0
    )""",
    """CREATE TABLE IF NOT EXISTS quiz_attempts (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        quiz_id TEXT NOT NULL,
        score INTEGER DEFAULT 0,
        answers TEXT,
        correct_answers TEXT,
        attempted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )""",
    """CREATE TABLE IF NOT EXISTS user_enrollments (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        course_id TEXT NOT NULL,
        progress INTEGER DEFAULT 0,
        enrolled_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        completed_at TIMESTAMP,
        expires_at TIMESTAMP,
        UNIQUE(user_id, course_id)
    )""",
    """CREATE TABLE IF NOT EXISTS user_progress (
        id SERIAL PRIMARY KEY,
        user_id TEXT NOT NULL,
        course_id TEXT NOT NULL,
        lesson_id TEXT NOT NULL,
        is_completed INTEGER DEFAULT 0,
        quiz_score INTEGER,
        completed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, course_id, lesson_id)
    )""",
    """CREATE TABLE IF NOT EXISTS reviews (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        course_id TEXT NOT NULL,
        rating INTEGER NOT NULL,
        content TEXT,
        user_name TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )""",
    """CREATE TABLE IF NOT EXISTS issued_certificates (
        id TEXT PRIMARY KEY,
        cert_id TEXT UNIQUE NOT NULL,
        user_id TEXT NOT NULL,
        course_id TEXT NOT NULL,
        user_name TEXT NOT NULL,
        certificate_name TEXT,
        name_change_count INTEGER DEFAULT 0,
        course_name TEXT NOT NULL,
        instructor_name TEXT NOT NULL,
        issued_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )""",
    """CREATE TABLE IF NOT EXISTS lesson_discussions (
        id TEXT PRIMARY KEY,
        course_id TEXT NOT NULL,
        lesson_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        user_name TEXT NOT NULL,
        user_avatar TEXT,
        content TEXT NOT NULL,
        parent_id TEXT,
        upvotes INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )""",
    """CREATE TABLE IF NOT EXISTS discussion_upvotes (
        id SERIAL PRIMARY KEY,
        discussion_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        UNIQUE(discussion_id, user_id)
    )""",
    """CREATE TABLE IF NOT EXISTS homepage_comments (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        user_name TEXT NOT NULL,
        user_avatar TEXT,
        content TEXT NOT NULL,
        parent_id TEXT,
        edited_at TIMESTAMP,
        likes_count INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )""",
    """CREATE TABLE IF NOT EXISTS homepage_comment_likes (
        id SERIAL PRIMARY KEY,
        comment_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        UNIQUE(comment_id, user_id)
    )""",
    """CREATE TABLE IF NOT EXISTS platform_config (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )""",
    """CREATE TABLE IF NOT EXISTS instructor_revenue_splits (
        instructor_id TEXT PRIMARY KEY,
        instructor_share REAL NOT NULL,
        admin_share REAL NOT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_by TEXT
    )""",
    """CREATE TABLE IF NOT EXISTS instructor_guide_steps (
        id SERIAL PRIMARY KEY,
        step_number INTEGER NOT NULL,
        title TEXT NOT NULL,
        content TEXT NOT NULL
    )""",
    """CREATE TABLE IF NOT EXISTS user_settings (
        user_id TEXT PRIMARY KEY,
        email_notifications INTEGER DEFAULT 1,
        push_notifications INTEGER DEFAULT 1,
        language TEXT DEFAULT 'en',
        timezone TEXT DEFAULT 'UTC'
    )""",
    """CREATE TABLE IF NOT EXISTS instructor_applications (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL UNIQUE,
        status TEXT DEFAULT 'pending',
        bio TEXT,
        title TEXT,
        field TEXT,
        experience TEXT,
        location TEXT,
        website TEXT,
        applied_at TIMESTAMP,
        submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        registration_fee REAL DEFAULT 0,
        registration_paid_at TIMESTAMP,
        registration_payment_id TEXT,
        ghana_card_number TEXT,
        ghana_post_gps TEXT,
        id_type TEXT DEFAULT 'ghana_card',
        id_number TEXT,
        country TEXT,
        region TEXT,
        district TEXT,
        city TEXT,
        street_address TEXT,
        postal_code TEXT,
        digital_address TEXT,
        phone TEXT,
        profile_completed_at TIMESTAMP,
        agreement_version TEXT,
        agreement_accepted_at TIMESTAMP
    )""",
    """CREATE TABLE IF NOT EXISTS instructor_guide (
        id SERIAL PRIMARY KEY,
        step_number INTEGER NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        content TEXT,
        video_url TEXT,
        "order" INTEGER DEFAULT 0,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )""",
    """CREATE TABLE IF NOT EXISTS issued_badges (
        id SERIAL PRIMARY KEY,
        badge_id TEXT,
        user_id TEXT NOT NULL,
        user_name TEXT,
        badge_name TEXT,
        name_change_count INTEGER DEFAULT 0,
        badge_key TEXT NOT NULL,
        badge_title TEXT,
        earned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, badge_key)
    )""",
    """CREATE TABLE IF NOT EXISTS notifications (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        type TEXT NOT NULL,
        title TEXT NOT NULL,
        message TEXT,
        data TEXT,
        read INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )""",
    # ── Email usage counters (one row per provider/account) ────────────────
    # Application-level tallies, incremented only on a confirmed send. When a
    # provider exposes a real quota we store it in *_reported fields and mark
    # the source as 'provider'; otherwise the count is an app estimate.
    """CREATE TABLE IF NOT EXISTS email_usage (
        provider TEXT PRIMARY KEY,
        sent_total INTEGER DEFAULT 0,
        sent_today INTEGER DEFAULT 0,
        day_key TEXT,
        last_sent_at TIMESTAMP,
        last_error TEXT,
        configured_limit INTEGER DEFAULT 0,
        limit_source TEXT DEFAULT 'estimate',
        reported_quota INTEGER,
        reported_remaining INTEGER,
        reported_at TIMESTAMP,
        last_alert_level TEXT,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )""",
    """CREATE TABLE IF NOT EXISTS payments (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        course_id TEXT NOT NULL,
        amount REAL NOT NULL,
        status TEXT DEFAULT 'pending',
        reference TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )""",
    # ── Transactions / receipts (purchases + payouts) ──────────────────────
    """CREATE TABLE IF NOT EXISTS transactions (
        id TEXT PRIMARY KEY,
        receipt_id TEXT UNIQUE NOT NULL,
        type TEXT NOT NULL DEFAULT 'purchase',
        user_id TEXT,
        user_name TEXT,
        user_email TEXT,
        course_id TEXT,
        course_title TEXT,
        instructor_id TEXT,
        amount REAL NOT NULL DEFAULT 0,
        currency TEXT DEFAULT 'GHS',
        instructor_share REAL DEFAULT 0,
        platform_share REAL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'pending',
        provider TEXT DEFAULT 'stub',
        provider_ref TEXT,
        payment_method TEXT,
        payment_details TEXT,
        deleted_by_user INTEGER DEFAULT 0,
        notes TEXT,
        payout_status TEXT DEFAULT 'pending',
        payout_transaction_id TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )""",
    # ── Time tracking — accumulated seconds per (user, course) ─────────────
    """CREATE TABLE IF NOT EXISTS time_tracking (
        user_id TEXT NOT NULL,
        course_id TEXT NOT NULL,
        total_seconds INTEGER NOT NULL DEFAULT 0,
        last_seen TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (user_id, course_id)
    )""",
    # ── Coupons ────────────────────────────────────────────────────────────
    """CREATE TABLE IF NOT EXISTS coupons (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL UNIQUE,
        discount_type TEXT NOT NULL DEFAULT 'percent',
        discount_value REAL NOT NULL DEFAULT 0,
        applies_to TEXT NOT NULL DEFAULT 'all',
        course_id TEXT,
        max_uses INTEGER,
        current_uses INTEGER DEFAULT 0,
        expires_at TIMESTAMP,
        active INTEGER DEFAULT 1,
        created_by TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )""",
    # ── Live cohort sessions ───────────────────────────────────────────────
    """CREATE TABLE IF NOT EXISTS live_sessions (
        id TEXT PRIMARY KEY,
        course_id TEXT NOT NULL,
        instructor_id TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        scheduled_at TIMESTAMP NOT NULL,
        duration_minutes INTEGER NOT NULL DEFAULT 60,
        meeting_url TEXT NOT NULL,
        recording_url TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )""",
    """CREATE TABLE IF NOT EXISTS live_session_rsvps (
        id SERIAL PRIMARY KEY,
        session_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        rsvped_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(session_id, user_id)
    )""",
    """CREATE TABLE IF NOT EXISTS platform_settings (
        key TEXT PRIMARY KEY,
        value TEXT,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_by TEXT
    )""",
    """CREATE TABLE IF NOT EXISTS email_verification_codes (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL,
        code_hash TEXT NOT NULL,
        expires_at TIMESTAMP NOT NULL,
        attempts INTEGER DEFAULT 0,
        used INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )""",
    # Anti-cheat: one row per started quiz attempt. Records the exact set of
    # questions (and option order) served to the student, so grading is done
    # against what they actually saw, not the ordered question table. Also
    # holds the authoritative deadline when the quiz has a time limit.
    """CREATE TABLE IF NOT EXISTS quiz_attempt_sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        quiz_id TEXT NOT NULL,
        course_id TEXT,
        lesson_id TEXT,
        started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        expires_at TIMESTAMP,
        served_questions TEXT,
        submitted INTEGER DEFAULT 0,
        score INTEGER,
        submitted_at TIMESTAMP
    )""",
    # Admin audit trail — append-only. Never updated or deleted through the API.
    """CREATE TABLE IF NOT EXISTS audit_log (
        id TEXT PRIMARY KEY,
        actor_id TEXT,
        actor_name TEXT,
        actor_role TEXT,
        action TEXT NOT NULL,
        target_type TEXT,
        target_id TEXT,
        target_label TEXT,
        details TEXT,
        ip TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )""",
    # Public blog posts (SEO).
    """CREATE TABLE IF NOT EXISTS blog_posts (
        id TEXT PRIMARY KEY,
        slug TEXT UNIQUE NOT NULL,
        title TEXT NOT NULL,
        excerpt TEXT,
        cover TEXT,
        body TEXT,
        author_id TEXT,
        author_name TEXT,
        tags TEXT,
        is_published INTEGER DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )""",
    # Password-reset requests track both manual review and automatic delivery.
    """CREATE TABLE IF NOT EXISTS password_reset_requests (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL,
        user_id TEXT,
        reason TEXT,
        status TEXT DEFAULT 'pending',
        delivery_error TEXT,
        handling_method TEXT,
        email_sent_at TIMESTAMP,
        link_generated_at TIMESTAMP,
        last_action_at TIMESTAMP,
        fallback_at TIMESTAMP,
        note TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        resolved_at TIMESTAMP,
        resolved_by TEXT
    )""",
    # One-time reset tokens. Only the SHA-256 hash is stored; the raw token is
    # shown to the admin once and never persisted, logged, or emailed in clear.
    """CREATE TABLE IF NOT EXISTS password_reset_tokens (
        id TEXT PRIMARY KEY,
        request_id TEXT,
        user_id TEXT NOT NULL,
        token_hash TEXT NOT NULL,
        expires_at TIMESTAMP NOT NULL,
        used INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_by TEXT
    )""",
    """CREATE TABLE IF NOT EXISTS push_subscriptions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        endpoint TEXT NOT NULL UNIQUE,
        p256dh TEXT NOT NULL,
        auth TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )""",
]

# Column migrations for existing databases
MIGRATIONS = [
    # Account deletion is a reversible soft-delete marker; existing users remain intact.
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS deleted_by TEXT",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS deletion_reason TEXT",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS deletion_cleared_at TIMESTAMP",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS deletion_cleared_by TEXT",
    # Keep the original email on a deleted account while freeing the UNIQUE
    # users.email value for a later, independent registration.
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS deleted_email TEXT",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS re_registered_to_user_id TEXT",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS re_registered_at TIMESTAMP",
    "CREATE INDEX IF NOT EXISTS idx_users_deleted_email ON users(deleted_email)",
    "CREATE INDEX IF NOT EXISTS idx_users_re_registered_to_user_id ON users(re_registered_to_user_id)",
    "CREATE INDEX IF NOT EXISTS idx_users_deleted_at ON users(deleted_at)",
    # Password-reset delivery diagnostics are additive for existing installations.
    "ALTER TABLE password_reset_requests ADD COLUMN IF NOT EXISTS delivery_error TEXT",
    "ALTER TABLE password_reset_requests ADD COLUMN IF NOT EXISTS handling_method TEXT",
    "ALTER TABLE password_reset_requests ADD COLUMN IF NOT EXISTS email_sent_at TIMESTAMP",
    "ALTER TABLE password_reset_requests ADD COLUMN IF NOT EXISTS link_generated_at TIMESTAMP",
    "ALTER TABLE password_reset_requests ADD COLUMN IF NOT EXISTS last_action_at TIMESTAMP",
    "ALTER TABLE password_reset_requests ADD COLUMN IF NOT EXISTS fallback_at TIMESTAMP",
    # Additive blog metadata migrations; existing articles are preserved.
    "ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS cover_alt TEXT",
    "ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS category TEXT",
    "ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS seo_title TEXT",
    "ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS seo_description TEXT",
    "ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS og_image TEXT",
    # ── NEW (Phase: payments + time + text lessons) ───────────────────────
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS payment_method TEXT",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS payment_details TEXT",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS payment_country TEXT DEFAULT 'GH'",
    "ALTER TABLE courses ADD COLUMN IF NOT EXISTS min_time_seconds INTEGER DEFAULT 0",
    "ALTER TABLE courses ADD COLUMN IF NOT EXISTS enforce_min_time INTEGER DEFAULT 0",
    "ALTER TABLE courses ADD COLUMN IF NOT EXISTS course_code TEXT",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified INTEGER DEFAULT 1",
    "ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS duration_seconds INTEGER DEFAULT 0",
    "ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS timer_enabled INTEGER DEFAULT 0",
    "ALTER TABLE lessons ADD COLUMN IF NOT EXISTS text_content TEXT",
    "ALTER TABLE lessons ADD COLUMN IF NOT EXISTS video_start_seconds INTEGER DEFAULT 0",
    "ALTER TABLE lessons ADD COLUMN IF NOT EXISTS video_end_seconds INTEGER DEFAULT 0",
    "ALTER TABLE lessons ADD COLUMN IF NOT EXISTS duration_seconds INTEGER DEFAULT 0",
    "ALTER TABLE lessons ADD COLUMN IF NOT EXISTS component_key TEXT",
    "ALTER TABLE courses ADD COLUMN IF NOT EXISTS weeks_required INTEGER DEFAULT 0",
    "ALTER TABLE transactions ADD COLUMN IF NOT EXISTS payout_status TEXT DEFAULT 'pending'",
    "ALTER TABLE transactions ADD COLUMN IF NOT EXISTS payout_transaction_id TEXT",
    # instructor_guide missing columns
    "ALTER TABLE instructor_guide ADD COLUMN IF NOT EXISTS description TEXT",
    "ALTER TABLE instructor_guide ADD COLUMN IF NOT EXISTS content TEXT",
    "ALTER TABLE instructor_guide ADD COLUMN IF NOT EXISTS video_url TEXT",
    'ALTER TABLE instructor_guide ADD COLUMN IF NOT EXISTS "order" INTEGER DEFAULT 0',
    "ALTER TABLE instructor_guide ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP",
    # reviews missing columns
    "ALTER TABLE reviews ADD COLUMN IF NOT EXISTS user_avatar TEXT",
    "ALTER TABLE reviews ADD COLUMN IF NOT EXISTS user_name TEXT",
    # instructor_applications missing columns
    "ALTER TABLE instructor_applications ADD COLUMN IF NOT EXISTS applied_at TIMESTAMP",
    "ALTER TABLE instructor_applications ADD COLUMN IF NOT EXISTS admin_note TEXT",
    "ALTER TABLE instructor_applications ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMP",
    "ALTER TABLE instructor_applications ADD COLUMN IF NOT EXISTS reviewed_by TEXT",
    "ALTER TABLE instructor_applications ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP",
    "ALTER TABLE instructor_applications ADD COLUMN IF NOT EXISTS location TEXT",
    "ALTER TABLE instructor_applications ADD COLUMN IF NOT EXISTS website TEXT",
    # Instructor registration: paid-registration fee + Ghana Card/GPS + agreement
    "ALTER TABLE instructor_applications ADD COLUMN IF NOT EXISTS registration_fee REAL DEFAULT 0",
    "ALTER TABLE instructor_applications ADD COLUMN IF NOT EXISTS registration_paid_at TIMESTAMP",
    "ALTER TABLE instructor_applications ADD COLUMN IF NOT EXISTS registration_payment_id TEXT",
    "ALTER TABLE instructor_applications ADD COLUMN IF NOT EXISTS ghana_card_number TEXT",
    "ALTER TABLE instructor_applications ADD COLUMN IF NOT EXISTS ghana_post_gps TEXT",
    "ALTER TABLE instructor_applications ADD COLUMN IF NOT EXISTS id_type TEXT DEFAULT 'ghana_card'",
    "ALTER TABLE instructor_applications ADD COLUMN IF NOT EXISTS id_number TEXT",
    # International instructor profile: country-aware identity + address.
    # Additive only — existing Ghana columns are untouched.
    "ALTER TABLE instructor_applications ADD COLUMN IF NOT EXISTS country TEXT",
    "ALTER TABLE instructor_applications ADD COLUMN IF NOT EXISTS region TEXT",
    "ALTER TABLE instructor_applications ADD COLUMN IF NOT EXISTS district TEXT",
    "ALTER TABLE instructor_applications ADD COLUMN IF NOT EXISTS city TEXT",
    "ALTER TABLE instructor_applications ADD COLUMN IF NOT EXISTS street_address TEXT",
    "ALTER TABLE instructor_applications ADD COLUMN IF NOT EXISTS postal_code TEXT",
    "ALTER TABLE instructor_applications ADD COLUMN IF NOT EXISTS digital_address TEXT",
    "ALTER TABLE instructor_applications ADD COLUMN IF NOT EXISTS phone TEXT",
    "ALTER TABLE instructor_applications ADD COLUMN IF NOT EXISTS profile_completed_at TIMESTAMP",
    # ── Backfill for existing (Ghanaian) instructors ─────────────────────────
    # An account that already supplied a Ghana Card / GhanaPost GPS is treated
    # as complete and country=GH, so nobody who registered before this change
    # is locked out of their dashboard. Idempotent: guarded on NULL/empty.
    "UPDATE instructor_applications SET country='GH'"
    " WHERE (country IS NULL OR country='')"
    " AND (ghana_card_number IS NOT NULL OR ghana_post_gps IS NOT NULL)",
    "UPDATE instructor_applications SET profile_completed_at=CURRENT_TIMESTAMP"
    " WHERE profile_completed_at IS NULL AND country='GH'"
    " AND (ghana_card_number IS NOT NULL OR ghana_post_gps IS NOT NULL)",
    "ALTER TABLE instructor_applications ADD COLUMN IF NOT EXISTS agreement_version TEXT",
    "ALTER TABLE instructor_applications ADD COLUMN IF NOT EXISTS agreement_accepted_at TIMESTAMP",
    # users missing columns
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS instructor_title TEXT",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS phone TEXT",
    # Courses status column for admin views
    "ALTER TABLE courses ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'published'",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS instructor_field TEXT",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS instructor_status TEXT DEFAULT 'none'",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS bio TEXT",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS location TEXT",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS website TEXT",
    "ALTER TABLE lessons ADD COLUMN is_final INTEGER DEFAULT 0",
    "ALTER TABLE homepage_comments ADD COLUMN parent_id TEXT",
    "ALTER TABLE homepage_comments ADD COLUMN edited_at TIMESTAMP",
    "ALTER TABLE homepage_comments ADD COLUMN likes_count INTEGER DEFAULT 0",
    "ALTER TABLE user_stats ADD COLUMN is_profile_complete INTEGER DEFAULT 0",
    "ALTER TABLE user_stats ADD COLUMN total_earnings REAL DEFAULT 0",
    "ALTER TABLE user_stats ADD COLUMN average_rating REAL DEFAULT 0",
    "ALTER TABLE courses ADD COLUMN is_published INTEGER DEFAULT 1",
    "ALTER TABLE reviews ADD COLUMN user_name TEXT",
    "ALTER TABLE lesson_discussions ADD COLUMN IF NOT EXISTS user_role TEXT DEFAULT 'student'",
    "ALTER TABLE lesson_discussions ADD COLUMN IF NOT EXISTS is_pinned INTEGER DEFAULT 0",
    "ALTER TABLE lesson_discussions ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP",
    # issued_badges missing columns (for old DBs created before badge_id/user_name/badge_title)
    "ALTER TABLE issued_badges ADD COLUMN IF NOT EXISTS badge_id TEXT",
    "ALTER TABLE issued_badges ADD COLUMN IF NOT EXISTS user_name TEXT",
    "ALTER TABLE issued_badges ADD COLUMN IF NOT EXISTS badge_title TEXT",
    # Anti-cheat quizzes: number of randomly-served questions per attempt
    # (0 = serve every question, preserving existing quiz behaviour).
    "ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS questions_per_attempt INTEGER DEFAULT 0",
    "ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS shuffle_questions INTEGER DEFAULT 0",
    "ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS shuffle_options INTEGER DEFAULT 0",
    "ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS attempts_enabled INTEGER",
    "ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS extra_attempt_price REAL DEFAULT 0",
    # pass_score is read when deciding whether a final exam earns a certificate,
    # so it must exist on every database, including ones created before the
    # column was introduced.
    "ALTER TABLE quizzes ADD COLUMN IF NOT EXISTS pass_score INTEGER DEFAULT 70",
    # is_bank marks a question as part of the pool that randomisation draws from.
    "ALTER TABLE quiz_questions ADD COLUMN IF NOT EXISTS is_bank INTEGER DEFAULT 1",
    # Credential revocation — a revoked certificate/badge still exists but the
    # public /api/verify check reports it as invalid. NULL revoked_at = active.
    "ALTER TABLE issued_certificates ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMP",
    "ALTER TABLE issued_certificates ADD COLUMN IF NOT EXISTS revoked_by TEXT",
    "ALTER TABLE issued_certificates ADD COLUMN IF NOT EXISTS revoke_reason TEXT",
    "ALTER TABLE issued_badges ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMP",
    "ALTER TABLE issued_badges ADD COLUMN IF NOT EXISTS revoked_by TEXT",
    "ALTER TABLE issued_badges ADD COLUMN IF NOT EXISTS revoke_reason TEXT",
    # Session revocation counter. Bumped on an emergency password reset so tokens
    # minted before the reset are rejected. See security._resolve_user().
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INTEGER DEFAULT 0",
    # Course visibility is separate from publishing. Default 1 keeps every
    # EXISTING course visible (no surprise hiding on deploy); create_course
    # explicitly inserts 0 so NEW instructor courses start hidden.
    "ALTER TABLE courses ADD COLUMN IF NOT EXISTS is_visible INTEGER DEFAULT 1",
    "ALTER TABLE courses ADD COLUMN IF NOT EXISTS visibility_updated_at TIMESTAMP",
    # A credential's public verification id must be unique, exactly like
    # issued_certificates.cert_id. Idempotent and additive — if legacy rows
    # already collide the index is simply skipped, never a destructive change.
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_issued_badges_badge_id ON issued_badges(badge_id)",
]


def _postgres_migration_target(statement):
    """Return the schema object changed by a supported additive migration."""
    column_match = re.match(
        r'^\s*ALTER\s+TABLE\s+([A-Za-z_][\w]*)\s+ADD\s+COLUMN'
        r'(?:\s+IF\s+NOT\s+EXISTS)?\s+(?:"([^"]+)"|([A-Za-z_][\w]*))',
        statement,
        re.IGNORECASE,
    )
    if column_match:
        column = column_match.group(2) or column_match.group(3)
        return ('column', (column_match.group(1).lower(), column.lower()))

    index_match = re.match(
        r'^\s*CREATE\s+(?:UNIQUE\s+)?INDEX\s+'
        r'(?:IF\s+NOT\s+EXISTS\s+)?([A-Za-z_][\w]*)\s+ON\s+([A-Za-z_][\w]*)',
        statement,
        re.IGNORECASE,
    )
    if index_match:
        return ('index', index_match.group(1).lower())
    return None


def _pending_postgres_migrations(migrations, existing_columns, existing_indexes):
    """Skip additive DDL whose target is already present in the live schema."""
    pending = []
    for statement in migrations:
        target = _postgres_migration_target(statement)
        if target and target[0] == 'column' and target[1] in existing_columns:
            continue
        if target and target[0] == 'index' and target[1] in existing_indexes:
            continue
        pending.append(statement)
    return pending


# ── init_db ───────────────────────────────────────────────────────────────────
def init_db(app):
    """
    Create all database tables and run migrations.
    Called once when the app starts.
    Works with both Neon Postgres and local SQLite.
    """
    use_pg = app.config.get('USE_POSTGRES')

    if use_pg:
        import psycopg2
        conn = psycopg2.connect(app.config['DATABASE_URL'])
        conn.autocommit = False
        cur = conn.cursor()

        for table_sql in TABLES:
            try:
                cur.execute(table_sql)
                conn.commit()
            except Exception as e:
                conn.rollback()
                # Table already exists — fine

        # Read the current schema once. Re-running hundreds of no-op
        # ALTER TABLE ... ADD COLUMN IF NOT EXISTS statements on every worker
        # restart emits DDL notifications and repeatedly reloads PostgREST's
        # schema cache. Only execute migrations whose target is actually absent.
        existing_columns = None
        existing_indexes = None
        try:
            cur.execute(
                "SELECT table_name, column_name FROM information_schema.columns "
                "WHERE table_schema = current_schema()"
            )
            existing_columns = {
                (str(row[0]).lower(), str(row[1]).lower())
                for row in cur.fetchall()
            }
            cur.execute(
                "SELECT indexname FROM pg_indexes WHERE schemaname = current_schema()"
            )
            existing_indexes = {str(row[0]).lower() for row in cur.fetchall()}
        except Exception as e:
            conn.rollback()
            print(
                f'⚠ Could not inspect existing migration targets '
                f'({type(e).__name__}); falling back to idempotent migrations'
            )

        pending_migrations = (
            _pending_postgres_migrations(MIGRATIONS, existing_columns, existing_indexes)
            if existing_columns is not None and existing_indexes is not None
            else MIGRATIONS
        )
        skipped_migrations = len(MIGRATIONS) - len(pending_migrations)
        if skipped_migrations:
            print(f'ℹ Skipped {skipped_migrations} already-applied schema migrations')

        for m in pending_migrations:
            try:
                # Preserve compatibility with older migration statements that
                # do not explicitly include IF NOT EXISTS.
                if 'IF NOT EXISTS' in m.upper():
                    pg_m = m
                else:
                    pg_m = m.replace('ADD COLUMN ', 'ADD COLUMN IF NOT EXISTS ')
                cur.execute(pg_m)
                conn.commit()
                target = _postgres_migration_target(m)
                if target and target[0] == 'column' and existing_columns is not None:
                    existing_columns.add(target[1])
                elif target and target[0] == 'index' and existing_indexes is not None:
                    existing_indexes.add(target[1])
                print(f'✅ Migration OK: {pg_m[:80]}')
            except Exception as e:
                conn.rollback()
                print(f'⚠ Migration skipped ({type(e).__name__}): {m[:80]} — {str(e)[:120]}')

        # One-time, non-destructive compatibility migration for accounts deleted
        # before email reuse was supported. Preserve the original address in
        # deleted_email and replace only the UNIQUE login column with a reserved
        # tombstone. Related records remain linked by the unchanged user id.
        try:
            cur.execute(
                "UPDATE users SET deleted_email=email, "
                "email='deleted+' || id || '@deleted.learnafrica.invalid' "
                "WHERE deleted_at IS NOT NULL AND deleted_email IS NULL"
            )
            conn.commit()
        except Exception as e:
            conn.rollback()
            print(f'⚠ Deleted-account email migration skipped: {type(e).__name__}: {str(e)[:120]}')

        # Seed default config
        for kv in [('instructor_share', '50'), ('admin_share', '50')]:
            try:
                cur.execute(
                    "INSERT INTO platform_config (key, value) VALUES (%s, %s) "
                    "ON CONFLICT (key) DO NOTHING",
                    kv
                )
                conn.commit()
            except Exception:
                conn.rollback()

        cur.close()
        conn.close()

    else:
        # SQLite — adapt SERIAL to INTEGER PRIMARY KEY AUTOINCREMENT
        import os as _os
        db_dir = _os.path.dirname(app.config['DATABASE'])
        if db_dir:
            _os.makedirs(db_dir, exist_ok=True)
        conn = _sq.connect(app.config['DATABASE'])
        conn.execute("PRAGMA foreign_keys = ON")
        c = conn.cursor()

        for table_sql in TABLES:
            lite_sql = (table_sql
                        .replace('SERIAL PRIMARY KEY', 'INTEGER PRIMARY KEY AUTOINCREMENT')
                        .replace(' IF NOT EXISTS (', ' IF NOT EXISTS\n    ('))
            try:
                c.execute(lite_sql)
            except Exception:
                pass

        for m in MIGRATIONS:
            # SQLite doesn't support "ADD COLUMN IF NOT EXISTS" — strip and check manually.
            try:
                # Parse out "ALTER TABLE <name> ADD COLUMN [IF NOT EXISTS] <col> ..."
                m_clean = m.replace('ADD COLUMN IF NOT EXISTS', 'ADD COLUMN')
                if m_clean.upper().startswith('ALTER TABLE') and 'ADD COLUMN' in m_clean.upper():
                    # Extract table name and column name to check existence first
                    import re as _re
                    mt = _re.search(r'ALTER\s+TABLE\s+(\w+)\s+ADD\s+COLUMN\s+(\w+)', m_clean, _re.IGNORECASE)
                    if mt:
                        tbl, col = mt.group(1), mt.group(2)
                        cols = [r[1] for r in c.execute(f"PRAGMA table_info({tbl})").fetchall()]
                        if col in cols:
                            continue  # already exists
                c.execute(m_clean)
            except Exception:
                pass

        # One-time, non-destructive compatibility migration for older soft-deleted
        # accounts. SQLite supports the same concatenation used by Postgres.
        try:
            c.execute(
                "UPDATE users SET deleted_email=email, "
                "email='deleted+' || id || '@deleted.learnafrica.invalid' "
                "WHERE deleted_at IS NOT NULL AND deleted_email IS NULL"
            )
        except Exception as e:
            print(f'⚠ Deleted-account email migration skipped: {type(e).__name__}: {str(e)[:120]}')

        c.execute("INSERT OR IGNORE INTO platform_config (key,value) VALUES ('instructor_share','50')")
        c.execute("INSERT OR IGNORE INTO platform_config (key,value) VALUES ('admin_share','50')")
        conn.commit()
        conn.close()

    print("✅ Database ready")
