"""Isolated, admin-controlled recovery for missing course enrolments.

This module deliberately does not modify checkout, callbacks, or webhook handling.
"""
import json
import os
import uuid
from decimal import Decimal, InvalidOperation

from flask import Blueprint, jsonify, request, g
from .database import get_db, ensure_transactions_table
from .security import token_required

bp = Blueprint("payment_recovery", __name__)


def _uid():
    return str(g.current_user.get("user_id") or g.current_user.get("id") or "")


def _role():
    return str(g.current_user.get("role") or "").lower()


def _ensure_tables(db):
    db.execute("""
        CREATE TABLE IF NOT EXISTS payment_recovery_requests (
            id TEXT PRIMARY KEY,
            transaction_id TEXT,
            reference TEXT NOT NULL,
            student_id TEXT NOT NULL,
            course_id TEXT NOT NULL,
            instructor_id TEXT NOT NULL,
            submitted_by TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'awaiting_review',
            reason TEXT,
            verification_json TEXT,
            reviewed_by TEXT,
            review_note TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    db.execute("""
        CREATE TABLE IF NOT EXISTS payment_recovery_audit (
            id TEXT PRIMARY KEY,
            request_id TEXT NOT NULL,
            actor_id TEXT NOT NULL,
            action TEXT NOT NULL,
            details TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    db.commit()


def _audit(db, request_id, action, details=None):
    db.execute(
        "INSERT INTO payment_recovery_audit (id,request_id,actor_id,action,details) VALUES (?,?,?,?,?)",
        (str(uuid.uuid4()), request_id, _uid(), action, json.dumps(details or {}))
    )


def _verify_paystack_against_transaction(reference, tx):
    """Verify the exact reference and match it to the stored student's payment."""
    import requests
    from decimal import Decimal, InvalidOperation

    secret = os.environ.get("PAYSTACK_SECRET_KEY")
    if not secret:
        return {"status": "unavailable", "verified": False, "message": "Paystack server key is not configured."}
    try:
        response = requests.get(
            "https://api.paystack.co/transaction/verify/" + requests.utils.quote(reference, safe=""),
            headers={"Authorization": "Bearer " + secret},
            timeout=15,
        )
        payload = response.json()
    except Exception:
        return {"status": "pending", "verified": False, "message": "Paystack could not be reached. Retry verification."}
    if not response.ok or not payload.get("status"):
        return {"status": "unable_to_verify", "verified": False, "message": payload.get("message") or "Paystack did not confirm this reference."}
    data = payload.get("data") or {}
    provider_status = str(data.get("status") or "").lower()
    if provider_status != "success":
        return {"status": provider_status or "pending", "verified": False, "message": "Paystack transaction is not successful."}
    if str(data.get("reference") or "") != str(reference):
        return {"status": "mismatch", "verified": False, "message": "Paystack returned a different transaction reference."}
    customer_email = str((data.get("customer") or {}).get("email") or "").strip().lower()
    expected_email = str(tx.get("user_email") or "").strip().lower()
    if not customer_email or not expected_email or customer_email != expected_email:
        return {"status": "mismatch", "verified": False, "message": "Paystack customer email does not match the LearnAfrica student account."}
    try:
        provider_amount = (Decimal(str(data.get("amount"))) / Decimal("100")).quantize(Decimal("0.01"))
        expected_amount = Decimal(str(tx.get("amount"))).quantize(Decimal("0.01"))
    except (InvalidOperation, TypeError, ValueError):
        return {"status": "mismatch", "verified": False, "message": "The transaction amount could not be validated."}
    provider_currency = str(data.get("currency") or "").upper()
    expected_currency = str(tx.get("currency") or "GHS").upper()
    if provider_amount != expected_amount or provider_currency != expected_currency:
        return {"status": "mismatch", "verified": False, "message": "Paystack amount or currency does not match the LearnAfrica transaction."}
    return {
        "status": "success", "verified": True, "amount": str(provider_amount),
        "currency": provider_currency, "customer_email": customer_email,
        "channel": data.get("channel") or "", "message": "Paystack payment verified and matched."
    }


@bp.route("/api/instructor/payment-recovery/courses", methods=["GET"])
@token_required
def instructor_recovery_courses():
    if _role() not in ("instructor", "admin", "superadmin"):
        return jsonify({"error": "Forbidden"}), 403
    db = get_db()
    rows = db.execute(
        "SELECT id,title FROM courses WHERE instructor_id=? ORDER BY title",
        (_uid(),)
    ).fetchall()
    return jsonify({"courses": [dict(row) for row in rows]})


@bp.route("/api/instructor/payment-recovery", methods=["GET", "POST"])
@token_required
def instructor_requests():
    if _role() not in ("instructor", "admin", "superadmin"):
        return jsonify({"error": "Forbidden"}), 403
    db = get_db()
    _ensure_tables(db)
    uid = _uid()
    if request.method == "GET":
        rows = db.execute(
            "SELECT r.*, t.user_name, t.user_email, t.course_title, t.amount, t.currency "
            "FROM payment_recovery_requests r LEFT JOIN transactions t ON t.id=r.transaction_id "
            "WHERE r.instructor_id=? ORDER BY r.created_at DESC", (uid,)
        ).fetchall()
        return jsonify({"requests": [dict(x) for x in rows]})
    data = request.get_json(silent=True) or {}
    reference = str(data.get("reference") or "").strip()
    course_id = str(data.get("course_id") or "").strip()
    student_email = str(data.get("student_email") or "").strip().lower()
    reason = str(data.get("reason") or "").strip()[:2000]
    if not reference or not course_id or not student_email:
        return jsonify({"error": "Reference, course and student email are required."}), 400
    course = db.execute("SELECT id,instructor_id FROM courses WHERE id=?", (course_id,)).fetchone()
    if not course or (course["instructor_id"] != uid and _role() not in ("admin","superadmin")):
        return jsonify({"error": "You can only submit recovery requests for your own courses."}), 403
    student = db.execute("SELECT id FROM users WHERE LOWER(email)=?", (student_email,)).fetchone()
    if not student:
        return jsonify({"error": "No student account was found for that email."}), 404
    tx = db.execute(
        "SELECT * FROM transactions WHERE provider_ref=? AND user_id=? AND course_id=? AND type='purchase'",
        (reference, student["id"], course_id)
    ).fetchone()
    # The transaction must exist in LearnAfrica's own records. A typed reference
    # alone is never sufficient evidence of payment.
    if not tx or str(tx["provider"] or "").lower() != "paystack":
        return jsonify({"error": "No matching Paystack course transaction was found in LearnAfrica records."}), 404
    existing = db.execute(
        "SELECT id FROM payment_recovery_requests WHERE transaction_id=? AND status NOT IN ('rejected','unable_to_verify')",
        (tx["id"],)
    ).fetchone()
    if existing:
        return jsonify({"error": "A recovery request already exists for this transaction.", "request_id": existing["id"]}), 409
    rid = str(uuid.uuid4())
    db.execute(
        "INSERT INTO payment_recovery_requests (id,transaction_id,reference,student_id,course_id,instructor_id,submitted_by,reason) VALUES (?,?,?,?,?,?,?,?)",
        (rid, tx["id"], reference, student["id"], course_id, course["instructor_id"], uid, reason)
    )
    _audit(db, rid, "submitted", {"reference": reference, "course_id": course_id})
    db.commit()
    return jsonify({"message": "Recovery request submitted for admin review.", "request_id": rid}), 201


@bp.route("/api/admin/payment-recovery", methods=["GET"])
@token_required
def admin_requests():
    if _role() not in ("admin", "superadmin"):
        return jsonify({"error": "Forbidden"}), 403
    db = get_db()
    _ensure_tables(db)
    q = str(request.args.get("q") or "").strip()
    sql = ("SELECT r.*, t.user_name, t.user_email, t.course_title, t.amount, t.currency, "
           "u.name AS student_name, u.email AS student_email FROM payment_recovery_requests r "
           "LEFT JOIN transactions t ON t.id=r.transaction_id LEFT JOIN users u ON u.id=r.student_id")
    args = ()
    if q:
        sql += " WHERE r.reference LIKE ? OR t.user_email LIKE ? OR t.user_name LIKE ? OR t.course_title LIKE ?"
        args = tuple([f"%{q}%"] * 4)
    sql += " ORDER BY r.created_at DESC LIMIT 250"
    rows = db.execute(sql, args).fetchall()
    return jsonify({"requests": [dict(x) for x in rows]})


@bp.route("/api/admin/payment-recovery/transactions", methods=["GET"])
@token_required
def search_payment_transactions():
    if _role() not in ("admin", "superadmin"):
        return jsonify({"error": "Forbidden"}), 403
    db = get_db()
    ensure_transactions_table(db)
    q = str(request.args.get("q") or "").strip()
    if len(q) < 2:
        return jsonify({"transactions": []})
    like = "%" + q + "%"
    rows = db.execute(
        """SELECT t.id AS transaction_id,t.provider_ref,t.user_id,t.user_name,t.user_email,
                  t.course_id,t.course_title,t.instructor_id,t.amount,t.currency,t.status,
                  CASE WHEN e.id IS NULL THEN 0 ELSE 1 END AS already_enrolled
           FROM transactions t
           LEFT JOIN user_enrollments e ON e.user_id=t.user_id AND e.course_id=t.course_id
           WHERE t.type='purchase' AND LOWER(COALESCE(t.provider,''))='paystack'
             AND (t.provider_ref LIKE ? OR t.user_email LIKE ? OR t.user_name LIKE ? OR t.course_title LIKE ?)
           ORDER BY t.created_at DESC LIMIT 100""",
        (like, like, like, like)
    ).fetchall()
    return jsonify({"transactions": [dict(row) for row in rows]})


@bp.route("/api/admin/payment-recovery/from-transaction", methods=["POST"])
@token_required
def create_admin_recovery_request():
    if _role() not in ("admin", "superadmin"):
        return jsonify({"error": "Forbidden"}), 403
    db = get_db()
    _ensure_tables(db)
    data = request.get_json(silent=True) or {}
    transaction_id = str(data.get("transaction_id") or "").strip()
    tx = db.execute(
        "SELECT * FROM transactions WHERE id=? AND type='purchase' AND LOWER(COALESCE(provider,''))='paystack'",
        (transaction_id,)
    ).fetchone()
    if not tx:
        return jsonify({"error": "A matching Paystack course transaction was not found."}), 404
    tx = dict(tx)
    existing = db.execute(
        "SELECT id FROM payment_recovery_requests WHERE transaction_id=? AND status NOT IN ('rejected','unable_to_verify')",
        (transaction_id,)
    ).fetchone()
    if existing:
        return jsonify({"message": "A recovery request already exists.", "request_id": existing["id"]}), 200
    if not tx.get("user_id") or not tx.get("course_id") or not tx.get("instructor_id") or not tx.get("provider_ref"):
        return jsonify({"error": "This transaction is missing the student, course, instructor, or Paystack reference needed for safe recovery."}), 409
    rid = str(uuid.uuid4())
    db.execute(
        "INSERT INTO payment_recovery_requests (id,transaction_id,reference,student_id,course_id,instructor_id,submitted_by,reason) VALUES (?,?,?,?,?,?,?,?)",
        (rid, transaction_id, tx["provider_ref"], tx["user_id"], tx["course_id"], tx["instructor_id"], _uid(), "Created by admin from the transaction search.")
    )
    _audit(db, rid, "created_by_admin", {"transaction_id": transaction_id, "reference": tx["provider_ref"]})
    db.commit()
    return jsonify({"message": "Payment added to the recovery review queue.", "request_id": rid}), 201


@bp.route("/api/admin/payment-recovery/<request_id>/verify", methods=["POST"])
@token_required
def verify_recovery(request_id):
    if _role() not in ("admin", "superadmin"):
        return jsonify({"error": "Forbidden"}), 403
    db = get_db()
    _ensure_tables(db)
    row = db.execute(
        "SELECT r.*,t.* FROM payment_recovery_requests r JOIN transactions t ON t.id=r.transaction_id WHERE r.id=?",
        (request_id,)
    ).fetchone()
    if not row:
        return jsonify({"error": "Recovery request not found."}), 404
    tx = dict(row)
    if str(tx.get("provider") or "").lower() != "paystack" or not tx.get("provider_ref") or tx["provider_ref"] != tx["reference"]:
        return jsonify({"error": "This record is not a matching Paystack transaction."}), 400
    if not os.environ.get("PAYSTACK_SECRET_KEY"):
        return jsonify({"error": "Paystack verification is unavailable: server key is not configured."}), 503
    result = _verify_paystack_against_transaction(tx["provider_ref"], tx)
    state = str(result.get("status") or "pending").lower()
    verified = bool(result.get("verified"))
    status = "verified" if verified else ("unable_to_verify" if state in ("failed", "unable_to_verify", "mismatch", "reversed") else "under_verification")
    safe = {key: result.get(key) for key in ("status", "verified", "amount", "currency", "customer_email", "channel", "message")}
    db.execute(
        "UPDATE payment_recovery_requests SET status=?,verification_json=?,updated_at=CURRENT_TIMESTAMP WHERE id=?",
        (status, json.dumps(safe), request_id)
    )
    _audit(db, request_id, "provider_verification", safe)
    db.commit()
    return jsonify({"status": status, "verification": safe})


@bp.route("/api/admin/payment-recovery/<request_id>/approve", methods=["POST"])
@token_required
def approve_recovery(request_id):
    if _role() not in ("admin", "superadmin"):
        return jsonify({"error": "Forbidden"}), 403
    db = get_db()
    _ensure_tables(db)
    row = db.execute(
        "SELECT r.*,t.provider,t.provider_ref,t.status AS transaction_status,t.type,t.amount,t.currency,t.user_email "
        "FROM payment_recovery_requests r JOIN transactions t ON t.id=r.transaction_id WHERE r.id=?",
        (request_id,)
    ).fetchone()
    if not row:
        return jsonify({"error": "Recovery request not found."}), 404
    rec = dict(row)
    if rec["status"] != "verified" or rec["provider"] != "paystack" or rec["provider_ref"] != rec["reference"] or rec["type"] != "purchase":
        return jsonify({"error": "Verify the matching Paystack transaction successfully before approval."}), 409
    # Recheck provider at approval time; a stored verification result is not a
    # substitute for a fresh server-side check.
    fresh = _verify_paystack_against_transaction(rec["provider_ref"], rec)
    if not fresh.get("verified"):
        return jsonify({"error": fresh.get("message") or "Paystack could not confirm a matching successful payment. No enrolment was changed."}), 409
    already = db.execute("SELECT 1 FROM user_enrollments WHERE user_id=? AND course_id=?", (rec["student_id"], rec["course_id"])).fetchone()
    if not already:
        db.execute(
            "INSERT INTO user_enrollments (id,user_id,course_id,enrolled_at,progress) VALUES (?,?,?,CURRENT_TIMESTAMP,0)",
            (str(uuid.uuid4()), rec["student_id"], rec["course_id"])
        )
    db.execute("UPDATE transactions SET status='success',updated_at=CURRENT_TIMESTAMP WHERE id=?", (rec["transaction_id"],))
    db.execute("UPDATE payment_recovery_requests SET status='recovered',reviewed_by=?,updated_at=CURRENT_TIMESTAMP WHERE id=?", (_uid(),request_id))
    _audit(db, request_id, "approved_and_enrolled", {"already_enrolled": bool(already)})
    db.commit()
    return jsonify({"message": "Payment confirmed. Course access has been restored.", "already_enrolled": bool(already)})


@bp.route("/api/admin/payment-recovery/<request_id>/reject", methods=["POST"])
@token_required
def reject_recovery(request_id):
    if _role() not in ("admin", "superadmin"):
        return jsonify({"error": "Forbidden"}), 403
    db = get_db()
    _ensure_tables(db)
    data = request.get_json(silent=True) or {}
    note = str(data.get("note") or "").strip()[:1000]
    row = db.execute("SELECT id FROM payment_recovery_requests WHERE id=?", (request_id,)).fetchone()
    if not row:
        return jsonify({"error": "Recovery request not found."}), 404
    db.execute("UPDATE payment_recovery_requests SET status='rejected',reviewed_by=?,review_note=?,updated_at=CURRENT_TIMESTAMP WHERE id=?", (_uid(),note,request_id))
    _audit(db, request_id, "rejected", {"note": note})
    db.commit()
    return jsonify({"message": "Recovery request rejected."})


def register_payment_recovery(app):
    app.register_blueprint(bp)
