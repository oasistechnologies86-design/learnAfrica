"""Regression tests for process-local database schema-check caching."""
from flask import Flask

from app.database import (
    _SCHEMA_COLUMN_CACHE,
    _TRANSACTION_TABLES_READY,
    ensure_column,
    ensure_transactions_table,
    _pending_postgres_migrations,
    _postgres_migration_target,
)


class _Result:
    def __init__(self, row=None):
        self.row = row

    def fetchone(self):
        return self.row

    def fetchall(self):
        return []


class _FakeDB:
    def __init__(self, column_exists=True):
        self.column_exists = column_exists
        self.statements = []

    def execute(self, sql, params=()):
        self.statements.append((sql, params))
        if "information_schema.columns" in sql:
            return _Result({"present": 1} if self.column_exists else None)
        if "PRAGMA table_info" in sql:
            return _Result()
        return _Result()

    def commit(self):
        pass


def _app():
    app = Flask(__name__)
    app.config.update(
        USE_POSTGRES=True,
        DATABASE_URL="postgresql://schema-cache-regression-test",
        DATABASE=":memory:",
    )
    return app


def test_existing_column_check_is_cached_across_request_connections():
    _SCHEMA_COLUMN_CACHE.clear()
    app = _app()
    first_db = _FakeDB(column_exists=True)
    second_db = _FakeDB(column_exists=True)

    with app.app_context():
        assert ensure_column(first_db, "users", "avatar", "TEXT") is True
        assert ensure_column(second_db, "users", "avatar", "TEXT") is True

    assert len(first_db.statements) == 1
    assert second_db.statements == []


def test_missing_column_is_altered_once_then_cached():
    _SCHEMA_COLUMN_CACHE.clear()
    app = _app()
    db = _FakeDB(column_exists=False)

    with app.app_context():
        assert ensure_column(db, "users", "cache_test_column", "TEXT") is True
        assert ensure_column(db, "users", "cache_test_column", "TEXT") is True

    assert len(db.statements) == 2
    assert "information_schema.columns" in db.statements[0][0]
    assert "ALTER TABLE users ADD COLUMN cache_test_column TEXT" in db.statements[1][0]


def test_transactions_tables_are_created_once_per_database_process():
    _SCHEMA_COLUMN_CACHE.clear()
    _TRANSACTION_TABLES_READY.clear()
    app = _app()
    db = _FakeDB(column_exists=True)

    with app.app_context():
        assert ensure_transactions_table(db) is True
        first_count = len(db.statements)
        assert ensure_transactions_table(db) is True

    create_statements = [
        sql for sql, _ in db.statements
        if sql.lstrip().upper().startswith("CREATE TABLE IF NOT EXISTS")
    ]
    assert len(create_statements) == 5  # transactions, time_tracking, statement_requests, payout_requests, instructor_revenue_splits
    assert len(db.statements) == first_count

def test_postgres_startup_skips_existing_columns_and_indexes():
    migrations = [
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS phone TEXT",
        'ALTER TABLE instructor_guide ADD COLUMN IF NOT EXISTS "order" INTEGER DEFAULT 0',
        "CREATE UNIQUE INDEX IF NOT EXISTS idx_issued_badges_badge_id ON issued_badges(badge_id)",
        "UPDATE instructor_applications SET country='GH' WHERE country IS NULL",
        "ALTER TABLE courses ADD COLUMN IF NOT EXISTS new_visibility_flag INTEGER DEFAULT 1",
    ]
    existing_columns = {
        ("users", "phone"),
        ("instructor_guide", "order"),
    }
    existing_indexes = {"idx_issued_badges_badge_id"}

    assert _postgres_migration_target(migrations[1]) == ("column", ("instructor_guide", "order"))
    assert _postgres_migration_target(migrations[2]) == ("index", "idx_issued_badges_badge_id")
    assert _pending_postgres_migrations(
        migrations, existing_columns, existing_indexes
    ) == [
        migrations[3],
        migrations[4],
    ]


if __name__ == "__main__":
    test_existing_column_check_is_cached_across_request_connections()
    test_missing_column_is_altered_once_then_cached()
    test_transactions_tables_are_created_once_per_database_process()
    test_postgres_startup_skips_existing_columns_and_indexes()
    print("ALL DATABASE SCHEMA CACHE CHECKS PASSED")
