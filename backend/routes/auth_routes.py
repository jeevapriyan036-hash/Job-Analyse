"""Authentication routes: register, login, logout, and current user profile."""

from __future__ import annotations

import re
from datetime import datetime, timezone

from flask import Blueprint, g, jsonify, request
from sqlalchemy.exc import IntegrityError

from app.database import SessionLocal
from app.models import User
from services.auth_service import (
    create_access_token,
    hash_password,
    login_required,
    revoke_token,
    verify_password,
)

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


@auth_bp.post("/register")
def register():
    data = request.get_json(silent=True) or {}
    full_name = str(data.get("full_name") or "").strip()
    email = str(data.get("email") or "").strip().lower()
    password = str(data.get("password") or "")

    errors: dict[str, str] = {}
    if len(full_name) < 2 or len(full_name) > 120:
        errors["full_name"] = "Full name must be between 2 and 120 characters."
    if not EMAIL_RE.match(email) or len(email) > 191:
        errors["email"] = "Please provide a valid email address."
    if len(password) < 8:
        errors["password"] = "Password must be at least 8 characters long."
    if errors:
        return jsonify({"error": "Validation failed.", "fields": errors}), 400

    # SECURITY: Never allow public registration to set role='admin'
    db = SessionLocal()
    try:
        existing = db.query(User).filter_by(email=email).first()
        if existing is not None:
            return jsonify({"error": "An account with this email already exists."}), 409

        user = User(
            full_name=full_name,
            email=email,
            password_hash=hash_password(password),
            role="user",
        )
        db.add(user)
        db.commit()
        db.refresh(user)

        token, _jti, expires_at = create_access_token(user)
        return (
            jsonify(
                {
                    "message": "Registration successful.",
                    "token": token,
                    "expires_at": expires_at.isoformat(),
                    "user": user.to_public_dict(),
                }
            ),
            201,
        )
    except IntegrityError:
        db.rollback()
        return jsonify({"error": "An account with this email already exists."}), 409
    finally:
        db.close()


@auth_bp.post("/login")
def login():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email") or "").strip().lower()
    password = str(data.get("password") or "")

    if not email or not password:
        return jsonify({"error": "Email and password are required."}), 400

    db = SessionLocal()
    try:
        user = db.query(User).filter_by(email=email).first()
        if user is None or not verify_password(password, user.password_hash):
            return jsonify({"error": "Invalid email or password."}), 401

        token, _jti, expires_at = create_access_token(user)
        return jsonify(
            {
                "message": "Login successful.",
                "token": token,
                "expires_at": expires_at.isoformat(),
                "user": user.to_public_dict(),
            }
        )
    finally:
        db.close()


@auth_bp.post("/logout")
@login_required
def logout():
    payload = g.token_payload
    jti = payload["jti"]
    exp_ts = payload.get("exp")
    expires_at = datetime.fromtimestamp(exp_ts, tz=timezone.utc) if exp_ts else datetime.now(timezone.utc)
    revoke_token(jti=jti, user_id=g.current_user.id, expires_at=expires_at)
    return jsonify({"message": "Logged out successfully. This token has been revoked."})


@auth_bp.get("/me")
@login_required
def me():
    return jsonify({"user": g.current_user.to_public_dict()})
