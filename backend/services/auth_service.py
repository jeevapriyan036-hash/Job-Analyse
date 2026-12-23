"""Authentication helpers: bcrypt hashing, expiring JWTs, and DB-backed logout revocation."""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone
from functools import wraps
from typing import Callable

import bcrypt
import jwt
from flask import g, jsonify, request

from app.config import Config
from app.database import SessionLocal
from app.models import RevokedToken, User


def hash_password(plain_password: str) -> str:
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(plain_password.encode("utf-8"), salt).decode("utf-8")


def verify_password(plain_password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(plain_password.encode("utf-8"), password_hash.encode("utf-8"))
    except ValueError:
        return False


def create_access_token(user: User) -> tuple[str, str, datetime]:
    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(minutes=Config.JWT_EXPIRES_MINUTES)
    jti = uuid.uuid4().hex
    payload = {
        "sub": str(user.id),
        "email": user.email,
        "role": user.role,
        "jti": jti,
        "iat": int(now.timestamp()),
        "exp": int(expires_at.timestamp()),
    }
    token = jwt.encode(payload, Config.JWT_SECRET_KEY, algorithm="HS256")
    return token, jti, expires_at


def extract_bearer_token() -> str | None:
    auth_header = request.headers.get("Authorization", "")
    parts = auth_header.split()
    if len(parts) == 2 and parts[0].lower() == "bearer":
        return parts[1].strip()
    return None


def decode_and_verify_token(token: str) -> dict:
    return jwt.decode(token, Config.JWT_SECRET_KEY, algorithms=["HS256"])


def revoke_token(jti: str, user_id: int, expires_at: datetime) -> None:
    db = SessionLocal()
    try:
        existing = db.query(RevokedToken).filter_by(jti=jti).first()
        if not existing:
            db.add(RevokedToken(jti=jti, user_id=user_id, expires_at=expires_at))
        # Opportunistic cleanup of already-expired revocation rows
        db.query(RevokedToken).filter(RevokedToken.expires_at < datetime.now(timezone.utc)).delete()
        db.commit()
    finally:
        db.close()


def _authenticate_request():
    token = extract_bearer_token()
    if not token:
        return None, (jsonify({"error": "Authentication token is required."}), 401)

    try:
        payload = decode_and_verify_token(token)
    except jwt.ExpiredSignatureError:
        return None, (jsonify({"error": "Your session token has expired. Please log in again."}), 401)
    except jwt.InvalidTokenError:
        return None, (jsonify({"error": "Invalid authentication token."}), 401)

    jti = payload.get("jti")
    user_id_raw = payload.get("sub")
    if not jti or not user_id_raw:
        return None, (jsonify({"error": "Malformed authentication token."}), 401)

    db = SessionLocal()
    try:
        revoked = db.query(RevokedToken).filter_by(jti=jti).first()
        if revoked is not None:
            return None, (jsonify({"error": "This session token has been logged out. Please log in again."}), 401)

        user = db.query(User).filter_by(id=int(user_id_raw)).first()
        if user is None:
            return None, (jsonify({"error": "User account not found."}), 401)

        g.current_user = user
        g.token_payload = payload
        return user, None
    finally:
        db.close()


def login_required(fn: Callable):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        _user, error_response = _authenticate_request()
        if error_response is not None:
            return error_response
        return fn(*args, **kwargs)

    return wrapper


def admin_required(fn: Callable):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        user, error_response = _authenticate_request()
        if error_response is not None:
            return error_response
        if user.role != "admin":
            return jsonify({"error": "Administrator privileges are required."}), 403
        return fn(*args, **kwargs)

    return wrapper
