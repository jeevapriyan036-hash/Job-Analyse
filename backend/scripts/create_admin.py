"""CLI script to create or promote a JobShield admin user safely.

Admins are NEVER created through the public registration API.

Usage:
    python scripts/create_admin.py --name "Admin Name" --email admin@jobshield.local
    python scripts/create_admin.py --name "Admin Name" --email admin@jobshield.local --password "StrongPassword123!"
"""

from __future__ import annotations

import argparse
import getpass
import sys
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

from app.database import SessionLocal, init_db  # noqa: E402
from app.models import User  # noqa: E402
from services.auth_service import hash_password  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(description="Create a JobShield administrator account.")
    parser.add_argument("--name", required=True, help="Full name of the admin user")
    parser.add_argument("--email", required=True, help="Admin email address")
    parser.add_argument("--password", required=False, help="Admin password (prompts securely if omitted)")
    args = parser.parse_args()

    email = args.email.strip().lower()
    full_name = args.name.strip()
    password = args.password or getpass.getpass("Enter admin password (min 8 characters): ")

    if len(password) < 8:
        print("Error: Password must be at least 8 characters long.", file=sys.stderr)
        sys.exit(1)

    init_db()
    db = SessionLocal()
    try:
        user = db.query(User).filter_by(email=email).first()
        if user is not None:
            user.full_name = full_name
            user.password_hash = hash_password(password)
            user.role = "admin"
            db.commit()
            print(f"Updated existing user '{email}' to role='admin'.")
        else:
            user = User(
                full_name=full_name,
                email=email,
                password_hash=hash_password(password),
                role="admin",
            )
            db.add(user)
            db.commit()
            print(f"Created admin user '{email}' (id={user.id}).")
    finally:
        db.close()


if __name__ == "__main__":
    main()
