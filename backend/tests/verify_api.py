"""End-to-end API, DB, security, ML prediction, negation, and logout-revocation tests."""

from __future__ import annotations

import os
import sys
import tempfile
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))


def run_tests() -> None:
    db_path = os.path.join(tempfile.gettempdir(), "jobshield_verify_api.db")
    if os.path.exists(db_path):
        os.remove(db_path)

    os.environ["DATABASE_URL"] = f"sqlite:///{db_path}"
    os.environ["SECRET_KEY"] = "test-secret-key-verification"
    os.environ["JWT_SECRET_KEY"] = "test-jwt-secret-key-verification"
    os.environ["FLASK_ENV"] = "testing"

    from app import create_app
    from app.database import SessionLocal, engine
    from app.models import User
    from services.auth_service import hash_password

    app = create_app()
    client = app.test_client()

    # 1. Health & Model info
    r = client.get("/api/health")
    assert r.status_code == 200, r.get_json()
    health = r.get_json()
    assert health["model_ready"] is True and health["database_connected"] is True
    print("1. HEALTH OK:", health)

    r = client.get("/api/model/info")
    assert r.status_code == 200
    info = r.get_json()
    assert info["calibrated"] is False and info["confidence_percentage_enabled"] is False
    print("2. MODEL INFO OK: clean_rows=", info["dataset"]["clean_rows"], "svm_f1=", info["svm_metrics"]["fraud_f1"])

    # 2. Register Alice (verify role escalation attempt is ignored)
    r = client.post(
        "/api/auth/register",
        json={
            "full_name": "Alice Student",
            "email": "alice@example.com",
            "password": "Password123!",
            "role": "admin",
        },
    )
    assert r.status_code == 201, r.get_json()
    alice = r.get_json()
    assert alice["user"]["role"] == "user", "Public registration must not grant admin role!"
    alice_hdr = {"Authorization": f"Bearer {alice['token']}"}
    print("3. REGISTER ALICE OK (role forced to 'user')")

    # Duplicate email returns 409
    r = client.post(
        "/api/auth/register",
        json={"full_name": "Alice Dup", "email": "alice@example.com", "password": "Password123!"},
    )
    assert r.status_code == 409

    # Register Bob
    r = client.post(
        "/api/auth/register",
        json={"full_name": "Bob Seeker", "email": "bob@example.com", "password": "Password123!"},
    )
    assert r.status_code == 201
    bob_hdr = {"Authorization": f"Bearer {r.get_json()['token']}"}

    # Unauthenticated request rejected
    assert client.get("/api/history").status_code == 401
    assert client.post("/api/predict", json={"title": "Test", "description": "Test"}).status_code == 401
    print("4. UNAUTHENTICATED GUARDS OK (401)")

    # 3. Admin creation via DB (same helper as CLI script)
    db = SessionLocal()
    db.add(
        User(
            full_name="Site Admin",
            email="admin@jobshield.local",
            password_hash=hash_password("AdminPass123!"),
            role="admin",
        )
    )
    db.commit()
    db.close()

    # Standard user blocked from admin endpoint
    assert client.get("/api/admin/stats", headers=alice_hdr).status_code == 403
    print("5. ADMIN GUARD FOR STANDARD USER OK (403)")

    # Admin login
    r = client.post(
        "/api/auth/login",
        json={"email": "admin@jobshield.local", "password": "AdminPass123!"},
    )
    assert r.status_code == 200
    admin_hdr = {"Authorization": f"Bearer {r.get_json()['token']}"}

    # 4. Prediction validation
    r = client.post("/api/predict", headers=alice_hdr, json={"title": "Missing Description"})
    assert r.status_code == 400
    print("6. VALIDATION MISSING DESCRIPTION OK (400)")

    # 5. Genuine job WITH anti-scam negation disclaimers (must NOT false-alarm!)
    r = client.post(
        "/api/predict",
        headers=alice_hdr,
        json={
            "title": "Junior Software Engineer",
            "company_name": "Northstar Cloud Systems",
            "company_profile": (
                "Northstar Cloud Systems is an enterprise SaaS company founded in 2016 "
                "building developer observability tools used by over 400 engineering teams."
            ),
            "description": (
                "We are looking for a Junior Software Engineer to design, build, test, and maintain "
                "REST APIs and React dashboards. Collaborate with senior engineers, participate in code "
                "reviews, and support deployments. We never charge a fee at any stage of recruitment "
                "and do not ask for OTP or bank account details during interviews."
            ),
            "qualifications": "Bachelor's degree in Computer Science, Python, React, SQL, and Git.",
            "salary_range": "60000-75000",
            "employment_type": "Full-time",
            "experience": "Entry level",
            "location": "US, TX, Austin",
            "application_method": "Official careers portal",
        },
    )
    assert r.status_code == 201, r.get_json()
    g_res = r.get_json()
    assert g_res["confidence_percentage"] is None
    assert g_res["is_probability"] is False
    g_flags = [i["key"] for i in g_res["indicators"] if i["triggered"]]
    print(
        f"7. GENUINE POSTING: {g_res['classification']} | score={g_res['risk_score']} "
        f"({g_res['risk_category']}) | margin={g_res['decision_score']} | flags={g_flags}"
    )
    assert "upfront_payment" not in g_flags, "Negation false alarm on fee disclaimer!"
    assert "sensitive_details" not in g_flags, "Negation false alarm on OTP/bank disclaimer!"

    # 6. Suspicious scam posting (multiple red flags)
    r = client.post(
        "/api/predict",
        headers=alice_hdr,
        json={
            "title": "Work From Home Data Entry Clerk - Immediate Joining",
            "company_name": "",
            "company_profile": "",
            "description": (
                "Urgently hiring! Limited slots remaining. Earn $500 per day with no skills needed "
                "and no interview required. Instant selection guaranteed! Send a refundable security "
                "deposit of $50 registration fee and share your OTP and bank account details. "
                "Contact us only on WhatsApp or Telegram at urgent.hiring2026@gmail.com."
            ),
            "qualifications": "No experience required.",
            "salary_range": "",
            "employment_type": "Part-time",
            "experience": "Not Applicable",
            "location": "Remote",
            "application_method": "WhatsApp / Gmail only",
        },
    )
    assert r.status_code == 201, r.get_json()
    s_res = r.get_json()
    s_flags = [i["key"] for i in s_res["indicators"] if i["triggered"]]
    print(
        f"8. SCAM POSTING: {s_res['classification']} | score={s_res['risk_score']} "
        f"({s_res['risk_category']}) | margin={s_res['decision_score']} | flags={s_flags} | "
        f"disagree={s_res['disagreement']['has_disagreement']}"
    )
    assert "upfront_payment" in s_flags
    assert "sensitive_details" in s_flags
    assert "personal_contact" in s_flags
    assert "unrealistic_earnings" in s_flags
    assert "pressure_unusual_instructions" in s_flags
    assert "missing_company_info" in s_flags
    assert s_res["risk_score"] >= 65

    # 7. History list, filters, and ownership isolation
    r = client.get("/api/history", headers=alice_hdr)
    assert r.status_code == 200 and r.get_json()["count"] == 2
    r = client.get("/api/history", headers=bob_hdr)
    assert r.status_code == 200 and r.get_json()["count"] == 0
    assert client.get(f"/api/history/{g_res['id']}", headers=bob_hdr).status_code == 403
    assert client.delete(f"/api/history/{g_res['id']}", headers=bob_hdr).status_code == 403
    print("9. OWNERSHIP ISOLATION OK (Bob got 403 on Alice's view/delete)")

    # 8. Admin statistics
    r = client.get("/api/admin/stats", headers=admin_hdr)
    assert r.status_code == 200
    stats = r.get_json()
    assert stats["totals"]["users"] == 3 and stats["totals"]["analyses"] == 2
    print("10. ADMIN STATS OK:", stats["totals"])

    # 9. Alice deletes own record
    assert client.delete(f"/api/history/{g_res['id']}", headers=alice_hdr).status_code == 200
    assert client.get("/api/history", headers=alice_hdr).get_json()["count"] == 1
    assert client.get(f"/api/history/{g_res['id']}", headers=alice_hdr).status_code == 404
    print("11. DELETE OWN RECORD OK")

    # 10. Logout immediately revokes JWT
    assert client.post("/api/auth/logout", headers=alice_hdr).status_code == 200
    assert client.get("/api/history", headers=alice_hdr).status_code == 401
    assert client.get("/api/auth/me", headers=alice_hdr).status_code == 401
    print("12. LOGOUT REVOCATION OK (401 on subsequent use of revoked token)")

    # 11. Expired token check
    import jwt
    from datetime import datetime, timedelta, timezone

    expired_token = jwt.encode(
        {
            "sub": str(alice["user"]["id"]),
            "jti": "expired-test-jti",
            "exp": int((datetime.now(timezone.utc) - timedelta(seconds=10)).timestamp()),
        },
        os.environ["JWT_SECRET_KEY"],
        algorithm="HS256",
    )
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {expired_token}"}).status_code == 401
    print("13. EXPIRED TOKEN REJECTED OK (401)")

    engine.dispose()
    if os.path.exists(db_path):
        os.remove(db_path)
    print("\nALL 13 BACKEND VERIFICATION CHECKS PASSED.")


if __name__ == "__main__":
    run_tests()
