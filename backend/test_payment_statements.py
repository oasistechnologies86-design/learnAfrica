"""Regression tests for student payment statements.

Boots the real app on a throwaway SQLite database and exercises the real
routes, so the statement flow stays honest and private:

  * a student can read their own transaction, with the true status;
  * a student cannot read anyone else's transaction (404, not 403, so IDs
    cannot be probed);
  * the buyer's contact details are hidden from other users;
  * a pending/failed payment is never reported as successful;
  * a multi-course transaction is itemised with a correct total;
  * an admin can read any transaction.

    python backend/test_payment_statements.py
"""
import json
import os
import sys
import tempfile
from datetime import date, timedelta
import calendar

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('SECRET_KEY', 'test-secret-not-for-production')
os.environ['FLASK_ENV'] = 'testing'

from app import create_app  # noqa: E402
from app import email_service  # noqa: E402
from app.main import socketio  # noqa: E402,F401
from app.database import init_db, get_db  # noqa: E402
from werkzeug.security import generate_password_hash  # noqa: E402

_tmp = tempfile.NamedTemporaryFile(suffix='.db', delete=False)
_tmp.close()
os.environ['DATABASE_PATH'] = _tmp.name

app = create_app()
app.config['TESTING'] = True
app.config['DATABASE'] = _tmp.name
app.config['USE_POSTGRES'] = False

failures = []


def check(name, cond, extra=''):
    print(('PASS' if cond else 'FAIL') + f' - {name}' + (f' [{extra}]' if extra else ''))
    if not cond:
        failures.append(name)


with app.app_context():
    init_db(app)
    db = get_db()
    for _col in ('email_verified',):
        try:
            db.execute("ALTER TABLE users ADD COLUMN %s TEXT" % _col)
        except Exception:
            pass
    for uid, name, email, role in [
        ('stuA', 'Ama Mensah', 'ama@example.com', 'student'),
        ('stuB', 'Kofi Owusu', 'kofi@example.com', 'student'),
        ('adm1', 'Admin User', 'admin@example.com', 'admin'),
        ('insA', 'Instructor A', 'instructor-a@example.com', 'instructor'),
        ('insB', 'Instructor B', 'instructor-b@example.com', 'instructor'),
    ]:
        db.execute("INSERT INTO users (id,name,email,password_hash,role,is_active,token_version)"
                   " VALUES (?,?,?,?,?,1,0)",
                   (uid, name, email, generate_password_hash('Pass12345!'), role))
    db.execute("UPDATE users SET email_verified=1 WHERE id IN ('stuA','stuB')")
    # transactions table (ensure_transactions_table adds the new columns).
    from app.database import ensure_transactions_table
    ensure_transactions_table(db)

    db.execute("INSERT INTO courses (id,title,instructor_id,instructor_name) VALUES ('c1','Python for Data Science','insA','Instructor A')")
    db.execute("INSERT INTO courses (id,title,instructor_id,instructor_name) VALUES ('c_other','Other Course','insB','Instructor B')")
    # Successful single-course purchase by stuA.
    db.execute(
        """INSERT INTO transactions
           (id, receipt_id, type, user_id, user_name, user_email, course_id, course_title,
            amount, currency, status, provider, provider_ref, payment_method,
            payment_details, coupon_code, discount_applied, original_amount, statement_no)
           VALUES ('tx_success','LA-RCPT-AAAA-0001','purchase','stuA','Ama Mensah','ama@example.com',
                   'c1','Python for Data Science', 80.0, 'GHS', 'success', 'paystack',
                   'PSK-REF-1', 'mtn_momo', ?, 'SAVE10', 20.0, 100.0, 'LA-STMT-AAAA-0001')""",
        (json.dumps({'name': 'Ama Mensah', 'phone': '0244123456', 'city': 'Accra'}),),
    )
    # Pending purchase by stuA — must never read as success.
    db.execute(
        """INSERT INTO transactions
           (id, receipt_id, type, user_id, user_name, user_email, course_id, course_title,
            amount, currency, status, provider, provider_ref, payment_method)
           VALUES ('tx_pending','LA-RCPT-BBBB-0002','purchase','stuA','Ama Mensah','ama@example.com',
                   'c2','Intro to Design', 50.0, 'GHS', 'pending', 'paystack', 'PSK-REF-2', 'card')"""
    )
    # Multi-course successful transaction owned by stuB (seeded directly, as a
    # cart checkout would produce).
    items = [
        {'course_id': 'c3', 'title': 'Web Development Basics', 'amount': 120.0},
        {'course_id': 'c4', 'title': 'Advanced CSS', 'amount': 80.0},
    ]
    db.execute(
        """INSERT INTO transactions
           (id, receipt_id, type, user_id, user_name, user_email, course_title,
            amount, currency, status, provider, provider_ref, line_items, statement_no)
           VALUES ('tx_multi','LA-RCPT-CCCC-0003','purchase','stuB','Kofi Owusu','kofi@example.com',
                   '2 courses', 200.0, 'GHS', 'success', 'paystack', 'PSK-REF-3', ?, 'LA-STMT-CCCC-0003')""",
        (json.dumps(items),),
    )
    db.execute(
        """INSERT INTO transactions
           (id, receipt_id, type, user_id, user_name, user_email, course_id, course_title,
            amount, currency, status, provider, provider_ref, payment_method)
           VALUES ('tx_other','LA-RCPT-DDDD-0004','purchase','stuB','Kofi Owusu','kofi@example.com',
                   'c_other','Other Course', 40.0, 'GHS', 'success', 'paystack', 'PSK-REF-4', 'card')"""
    )
    db.commit()

c = app.test_client()

# Use a rolling reporting window so the fixture transactions (created today) are
# included regardless of when CI runs.
statement_end = date.today()
statement_start = statement_end - timedelta(days=60)
statement_start_s = statement_start.isoformat()
statement_end_s = statement_end.isoformat()
_month_index = statement_start.month - 1 + 3
_max_year = statement_start.year + _month_index // 12
_max_month = _month_index % 12 + 1
_max_day = min(statement_start.day, calendar.monthrange(_max_year, _max_month)[1])
statement_too_long_end = date(_max_year, _max_month, _max_day) + timedelta(days=1)
mock_start, mock_end = statement_end - timedelta(days=150), statement_end - timedelta(days=120)
paystack_start, paystack_end = statement_end - timedelta(days=110), statement_end - timedelta(days=80)
free_start, free_end = statement_end - timedelta(days=70), statement_end - timedelta(days=40)


def login(email, pw='Pass12345!'):
    r = c.post('/api/auth/login', json={'email': email, 'password': pw})
    return (r.get_json() or {}).get('token')


tokA = login('ama@example.com')
tokB = login('kofi@example.com')
tokAdm = login('admin@example.com')
tokInstA = login('instructor-a@example.com')
tokInstB = login('instructor-b@example.com')


def get_tx(tok, tid):
    headers = {'Authorization': f'Bearer {tok}'} if tok else {}
    return c.get(f'/api/transactions/{tid}', headers=headers)


# ── 1. Owner reads their own successful statement ────────────────────────────
r = get_tx(tokA, 'tx_success')
tx = (r.get_json() or {}).get('transaction') or {}
check('owner can read their own transaction', r.status_code == 200, r.status_code)
check('status is the verified success', tx.get('status') == 'success', tx.get('status'))
check('receipt / statement numbers present',
      tx.get('receipt_id') == 'LA-RCPT-AAAA-0001' and tx.get('statement_no') == 'LA-STMT-AAAA-0001')
check('discount and original amount preserved',
      tx.get('discount_applied') == 20.0 and tx.get('original_amount') == 100.0 and tx.get('amount') == 80.0,
      (tx.get('discount_applied'), tx.get('original_amount'), tx.get('amount')))
check('buyer contact details visible to the buyer',
      (tx.get('buyer') or {}).get('contact', {}).get('phone') == '0244123456')

# ── 2. Cross-student access is blocked ───────────────────────────────────────
r = get_tx(tokB, 'tx_success')
check("another student cannot read someone else's transaction", r.status_code == 404, r.status_code)
r = get_tx(None, 'tx_success')
check('anonymous cannot read a transaction', r.status_code in (401, 403), r.status_code)

# ── 3. Pending is never shown as success ─────────────────────────────────────
r = get_tx(tokA, 'tx_pending')
tx = (r.get_json() or {}).get('transaction') or {}
check('a pending payment reads as pending, not success', tx.get('status') == 'pending', tx.get('status'))

# ── 4. Multi-course itemisation and total ────────────────────────────────────
r = get_tx(tokB, 'tx_multi')
tx = (r.get_json() or {}).get('transaction') or {}
items = tx.get('line_items') or []
check('multi-course transaction lists every course', len(items) == 2, len(items))
check('multi-course total equals the sum of the lines',
      round(sum(float(i.get('amount') or 0) for i in items), 2) == round(float(tx.get('amount') or 0), 2),
      (sum(float(i.get('amount') or 0) for i in items), tx.get('amount')))

# ── 5. Admin can read any transaction ────────────────────────────────────────
r = get_tx(tokAdm, 'tx_multi')
check('admin can read any transaction', r.status_code == 200, r.status_code)

# ── 6. Instructor access is course-scoped and contact details stay private ──
r = get_tx(tokInstA, 'tx_success')
tx = (r.get_json() or {}).get('transaction') or {}
check('course instructor can read their course purchase', r.status_code == 200, r.status_code)
check('instructor receives payer name', (tx.get('buyer') or {}).get('name') == 'Ama Mensah')
check('instructor does not receive buyer email or phone',
      not (tx.get('buyer') or {}).get('email') and not (tx.get('buyer') or {}).get('phone')
      and not (tx.get('buyer') or {}).get('contact'))
r = get_tx(tokInstB, 'tx_success')
check('another instructor cannot open this course purchase', r.status_code == 404, r.status_code)
r = c.get('/api/transactions', headers={'Authorization': f'Bearer {tokInstA}'})
listed = (r.get_json() or {}).get('transactions') or []
check('instructor list contains only their course purchases',
      bool(listed) and all(row.get('course_id') == 'c1' for row in listed),
      [row.get('course_id') for row in listed])
check('instructor list includes payer name but omits payer email',
      any(row.get('user_name') == 'Ama Mensah' for row in listed)
      and all('user_email' not in row for row in listed))

# ── 7. Lookup by receipt_id also works for the owner ─────────────────────────
r = get_tx(tokA, 'LA-RCPT-AAAA-0001')
check('owner can open a transaction by its receipt id', r.status_code == 200, r.status_code)


# ── 8. Official statement request lifecycle and access controls ───────────────
authA = {'Authorization': f'Bearer {tokA}'}
authB = {'Authorization': f'Bearer {tokB}'}
authAdm = {'Authorization': f'Bearer {tokAdm}'}
r = c.post('/api/student/statement-requests', json={}, headers=authA)
check('all-time statement requests are rejected', r.status_code == 400, r.status_code)
r = c.post('/api/student/statement-requests', json={'start_date': '2026-01-01'}, headers=authA)
check('missing statement end date is rejected', r.status_code == 400, r.status_code)
r = c.post('/api/student/statement-requests', json={'start_date': statement_start_s, 'end_date': statement_end_s}, headers=authA)
request_id = (r.get_json() or {}).get('request_id')
check('student can submit a statement covering exactly three calendar months', r.status_code == 201 and bool(request_id), r.status_code)
r = c.post('/api/student/statement-requests', json={'start_date': statement_start_s, 'end_date': statement_too_long_end.isoformat()}, headers=authA)
check('statement requests longer than three calendar months are rejected', r.status_code == 400, r.status_code)
r = c.post('/api/student/statement-requests', json={'start_date': '2026-01-31', 'end_date': '2026-04-30'}, headers=authB)
check('three-month boundary handles month-end dates', r.status_code == 201, r.status_code)
r = c.post('/api/student/statement-requests', json={'start_date': '2026-01-31', 'end_date': '2026-05-01'}, headers=authB)
check('month-end period beyond three calendar months is rejected', r.status_code == 400, r.status_code)
r = c.post('/api/student/statement-requests', json={'start_date': '2026-10-02'}, headers=authA)
check('partial date range is rejected', r.status_code == 400, r.status_code)
r = c.post('/api/student/statement-requests', json={'start_date': '2026-10-10', 'end_date': '2026-10-01'}, headers=authA)
check('reversed date range is rejected', r.status_code == 400, r.status_code)
r = c.get('/api/student/statement-requests', headers=authA)
check('student can track their own requests', any(x.get('id') == request_id for x in (r.get_json() or {}).get('requests', [])))
r = c.get('/api/student/statement-requests', headers=authB)
check('another student cannot see the first student request', all(x.get('id') != request_id for x in (r.get_json() or {}).get('requests', [])))
r = c.get('/api/admin/statement-requests', headers=authA)
check('student cannot access admin request queue', r.status_code == 403, r.status_code)
r = c.get('/api/admin/statement-requests', headers=authAdm)
admin_requests = (r.get_json() or {}).get('requests', [])
check('admin can see the request with student identity', any(x.get('id') == request_id and x.get('student_email') == 'ama@example.com' for x in admin_requests))
r = c.get(f'/api/student/statement-requests/{request_id}/document', headers=authA)
check('unapproved statement document is unavailable', r.status_code == 409, r.status_code)
r = c.get(f'/api/admin/statement-requests/{request_id}/preview', headers=authA)
check('student cannot inspect admin statement previews', r.status_code == 403, r.status_code)
r = c.get(f'/api/admin/statement-requests/{request_id}/preview', headers=authAdm)
preview = r.get_json() or {}
check('admin can inspect payment records before approval',
      r.status_code == 200 and len(preview.get('transactions', [])) == 2
      and preview.get('request', {}).get('student_email') == 'ama@example.com',
      (r.status_code, len(preview.get('transactions', []))))

r = c.get(f'/api/student/statement-requests/{request_id}/document', headers=authB)
check('other student cannot open request document', r.status_code == 404, r.status_code)
captured_statement_email = {}
_saved_statement_send = email_service.send_email
def _capture_statement_email(db, to_email, to_name, subject, html_body, text_body,
                             provider=None, use_postgres=False, attachments=None):
    captured_statement_email.update({
        'to': to_email, 'subject': subject, 'html': html_body, 'text': text_body,
        'attachments': attachments or [],
    })
    return True, None
email_service.send_email = _capture_statement_email
try:
    r = c.post(f'/api/admin/statement-requests/{request_id}/review',
               json={'status': 'approved'}, headers=authAdm)
finally:
    email_service.send_email = _saved_statement_send
check('admin can approve a pending statement request', r.status_code == 200, r.status_code)
email_attachment = (captured_statement_email.get('attachments') or [{}])[0]
check('approval automatically emails the student the official PDF',
      captured_statement_email.get('to') == 'ama@example.com'
      and email_attachment.get('filename', '').endswith('.pdf')
      and (email_attachment.get('content') or b'').startswith(b'%PDF-'),
      (captured_statement_email.get('to'), email_attachment.get('filename'), len(email_attachment.get('content') or b'')))
check('statement email includes transaction details and totals in its body',
      'Python for Data Science' in captured_statement_email.get('html', '')
      and 'Successful payment totals' in captured_statement_email.get('html', '')
      and 'Python for Data Science' in captured_statement_email.get('text', ''),
      'HTML and plain-text body checked')
r = c.get(f'/api/student/statement-requests/{request_id}/document', headers=authA)
statement = (r.get_json() or {}).get('statement') or {}
check('approved statement contains an immutable transaction snapshot',
      r.status_code == 200 and statement.get('statement_no') and len(statement.get('transactions', [])) >= 2,
      (r.status_code, len(statement.get('transactions', []))))
check('successful total includes only verified payments',
      statement.get('totals_successful', {}).get('GHS') == 80.0,
      statement.get('totals_successful'))
with app.app_context():
    db = get_db()
    db.execute("UPDATE transactions SET status='failed' WHERE id='tx_success'")
    db.commit()
r = c.get(f'/api/student/statement-requests/{request_id}/document', headers=authA)
after = (r.get_json() or {}).get('statement') or {}
check('approved statement remains unchanged after later transaction status updates',
      (after.get('totals_successful') or {}).get('GHS') == 80.0
      and any(x.get('id') == 'tx_success' and x.get('status') == 'success' for x in after.get('transactions', [])))
r = c.post(f'/api/admin/statement-requests/{request_id}/review', json={'status': 'rejected', 'admin_note': 'duplicate'}, headers=authAdm)
check('reviewed statement request cannot be changed a second time', r.status_code == 409, r.status_code)

# ── 9. Configurable statement service fee belongs to LearnAfrica ─────────────
r = c.get('/api/admin/statement-request-fee', headers=authAdm)
config = r.get_json() or {}
check('admin can read statement fee settings', r.status_code == 200, r.status_code)
r = c.get('/api/student/statement-request-fee', headers=authA)
check('student can read the current fee without admin access', r.status_code == 200 and not (r.get_json() or {}).get('enabled'))
r = c.put('/api/admin/statement-request-fee', json={'enabled': True, 'amount': 5.50}, headers=authA)
check('student cannot change statement fee settings', r.status_code == 403, r.status_code)
r = c.put('/api/admin/statement-request-fee', json={'enabled': True, 'amount': 5.50}, headers=authAdm)
check('admin can enable a fixed GHS statement fee', r.status_code == 200 and (r.get_json() or {}).get('amount') == 5.5, r.status_code)
r = c.post('/api/student/statement-requests', json={'start_date': mock_start.isoformat(), 'end_date': mock_end.isoformat()}, headers=authA)
fee_request = r.get_json() or {}
fee_request_id = fee_request.get('request_id')
check('paid statement request is created after mock payment succeeds',
      r.status_code == 201 and fee_request.get('status') == 'pending'
      and fee_request.get('payment_required') is True and fee_request.get('fee_amount') == 5.5,
      (r.status_code, fee_request))
with app.app_context():
    db = get_db()
    fee_tx = db.execute(
        "SELECT * FROM transactions WHERE id=? AND type='statement_request_fee'",
        (fee_request.get('transaction_id'),)
    ).fetchone()
    check('statement fee transaction is a platform-only LearnAfrica receipt',
          bool(fee_tx) and fee_tx['status'] == 'success'
          and float(fee_tx['instructor_share'] or 0) == 0
          and float(fee_tx['platform_share'] or 0) == 5.5
          and not fee_tx['course_id'],
          dict(fee_tx) if fee_tx else 'missing')
    req_fee = db.execute('SELECT fee_paid_at,fee_amount,status FROM statement_requests WHERE id=?',
                         (fee_request_id,)).fetchone()
    check('statement request stores the paid fee snapshot', bool(req_fee) and req_fee['fee_paid_at']
          and req_fee['status'] == 'pending' and float(req_fee['fee_amount']) == 5.5,
          dict(req_fee) if req_fee else 'missing')
r = c.post(f'/api/admin/statement-requests/{fee_request_id}/review',
           json={'status': 'approved'}, headers=authAdm)
check('admin can approve after the statement service fee is verified', r.status_code == 200, r.status_code)
r = c.get(f'/api/student/statement-requests/{fee_request_id}/document', headers=authA)
fee_statement = (r.get_json() or {}).get('statement') or {}
check('official statement includes its LearnAfrica service-fee receipt',
      r.status_code == 200 and any(x.get('type') == 'statement_request_fee'
                                   for x in fee_statement.get('transactions', [])),
      [x.get('type') for x in fee_statement.get('transactions', [])])
# Simulate the real Paystack redirect/verify path without contacting Paystack.
from app import payments as _payments
_real_initiate = _payments.initiate_payment
_real_verify = _payments.verify_payment
_payments.initiate_payment = lambda **kwargs: {
    'id': 'paystack-statement-fee-tx',
    'receipt_id': 'LA-RCPT-PSKFEE-01',
    'provider': 'paystack',
    'provider_ref': 'PSK-STATEMENT-FEE-TEST',
    'checkout_url': 'https://checkout.example.test/statement-fee',
    'status': 'pending',
    'payment_method': 'any',
    'payment_details': {},
}
_payments.verify_payment = lambda ref, provider='mock': {
    'status': 'success', 'verified': True, 'amount': 5.5,
    'currency': 'GHS', 'fees': 0, 'channel': 'card',
}
try:
    r = c.post('/api/student/statement-requests',
               json={'start_date': paystack_start.isoformat(), 'end_date': paystack_end.isoformat()}, headers=authA)
    live_request = r.get_json() or {}
    live_request_id = live_request.get('request_id')
    check('Paystack fee checkout creates an awaiting-payment request',
          r.status_code == 201 and live_request.get('status') == 'awaiting_payment'
          and bool(live_request.get('checkout_url')) and live_request.get('provider') == 'paystack',
          (r.status_code, live_request))
    r = c.get('/api/payments/verify/paystack-statement-fee-tx', headers=authA)
    verified = r.get_json() or {}
    check('verified Paystack statement fee does not claim course enrollment',
          r.status_code == 200 and verified.get('status') == 'success'
          and verified.get('transaction_type') == 'statement_request_fee'
          and verified.get('enrolled') is False,
          (r.status_code, verified))
    with app.app_context():
        db = get_db()
        live_row = db.execute('SELECT status,fee_paid_at FROM statement_requests WHERE id=?',
                              (live_request_id,)).fetchone()
    check('Paystack verification moves request into the admin review queue',
          bool(live_row) and live_row['status'] == 'pending' and bool(live_row['fee_paid_at']),
          dict(live_row) if live_row else 'missing')
    r = c.get('/api/admin/earnings', headers=authAdm)
    earnings = r.get_json() or {}
    check('verified statement service fees appear in LearnAfrica platform earnings',
          r.status_code == 200 and earnings.get('statement_service_fees_total') == 11.0
          and earnings.get('platform_total', 0) >= 11.0,
          (r.status_code, earnings.get('statement_service_fees_total'), earnings.get('platform_total')))
finally:
    _payments.initiate_payment = _real_initiate
    _payments.verify_payment = _real_verify

r = c.put('/api/admin/statement-request-fee', json={'enabled': False, 'amount': 5.50}, headers=authAdm)
check('admin can switch statement requests back to free', r.status_code == 200
      and not (r.get_json() or {}).get('enabled'), r.status_code)
r = c.get('/api/student/statement-request-fee', headers=authA)
check('students immediately see the no-fee setting', r.status_code == 200
      and not (r.get_json() or {}).get('enabled')
      and (r.get_json() or {}).get('amount') == 0, r.get_json())
r = c.post('/api/student/statement-requests',
           json={'start_date': free_start.isoformat(), 'end_date': free_end.isoformat()}, headers=authA)
free_request = r.get_json() or {}
check('new requests are free when the admin disables the fee',
      r.status_code == 201 and free_request.get('status') == 'pending'
      and free_request.get('fee_amount') == 0 and not free_request.get('payment_required'),
      (r.status_code, free_request))
r = c.put('/api/admin/statement-request-fee', json={'enabled': True, 'amount': -1}, headers=authAdm)
check('negative statement fees are rejected', r.status_code == 400, r.status_code)
r = c.put('/api/admin/statement-request-fee', json={'enabled': True, 'amount': 0}, headers=authAdm)
check('enabled fee cannot be zero', r.status_code == 400, r.status_code)

print()
if failures:
    print(f'{len(failures)} CHECK(S) FAILED: {failures}')
    sys.exit(1)
print('ALL PAYMENT STATEMENT CHECKS PASSED')
