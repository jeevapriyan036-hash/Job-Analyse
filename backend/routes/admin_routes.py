"""Admin statistics route (strictly protected by admin_required)."""

from __future__ import annotations

from collections import Counter, defaultdict

from flask import Blueprint, jsonify
from sqlalchemy import func

from app.database import SessionLocal
from app.models import JobPrediction, User
from services.auth_service import admin_required

admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")


@admin_bp.get("/stats")
@admin_required
def get_admin_stats():
    db = SessionLocal()
    try:
        total_users = db.query(func.count(User.id)).scalar() or 0
        total_analyses = db.query(func.count(JobPrediction.id)).scalar() or 0
        genuine_count = (
            db.query(func.count(JobPrediction.id))
            .filter(JobPrediction.classification == "Genuine Job")
            .scalar()
            or 0
        )
        suspicious_count = (
            db.query(func.count(JobPrediction.id))
            .filter(JobPrediction.classification == "Suspicious Job")
            .scalar()
            or 0
        )
        disagreement_count = (
            db.query(func.count(JobPrediction.id))
            .filter(JobPrediction.has_disagreement.is_(True))
            .scalar()
            or 0
        )

        # Risk category distribution
        risk_counts = {"Low": 0, "Medium": 0, "High": 0}
        for category, cnt in (
            db.query(JobPrediction.risk_category, func.count(JobPrediction.id))
            .group_by(JobPrediction.risk_category)
            .all()
        ):
            if category in risk_counts:
                risk_counts[category] = int(cnt)

        # Daily activity & triggered indicator tally
        all_predictions = (
            db.query(JobPrediction)
            .order_by(JobPrediction.created_at.desc(), JobPrediction.id.desc())
            .all()
        )
        daily_buckets: dict[str, dict[str, int]] = defaultdict(lambda: {"genuine": 0, "suspicious": 0})
        indicator_counter: Counter[str] = Counter()

        for row in all_predictions:
            day_key = row.created_at.strftime("%Y-%m-%d") if row.created_at else "Unknown"
            if row.classification == "Suspicious Job":
                daily_buckets[day_key]["suspicious"] += 1
            else:
                daily_buckets[day_key]["genuine"] += 1

            for ind in row.indicators_json or []:
                if ind.get("triggered"):
                    indicator_counter[ind.get("label", "Unknown")] += 1

        daily_activity = [
            {
                "date": day,
                "genuine": counts["genuine"],
                "suspicious": counts["suspicious"],
                "total": counts["genuine"] + counts["suspicious"],
            }
            for day, counts in sorted(daily_buckets.items())[-14:]
        ]

        # Recent activity (latest 15 analyses with user name/email)
        recent_rows = (
            db.query(JobPrediction, User.full_name, User.email)
            .join(User, JobPrediction.user_id == User.id)
            .order_by(JobPrediction.created_at.desc(), JobPrediction.id.desc())
            .limit(15)
            .all()
        )
        recent_activity = [
            {
                "id": pred.id,
                "job_title": pred.job_title,
                "company_name": pred.company_name or "",
                "user_name": full_name,
                "user_email": email,
                "classification": pred.classification,
                "risk_score": pred.risk_score,
                "risk_category": pred.risk_category,
                "has_disagreement": bool(pred.has_disagreement),
                "created_at": pred.created_at.isoformat() if pred.created_at else None,
            }
            for pred, full_name, email in recent_rows
        ]

        return jsonify(
            {
                "totals": {
                    "users": int(total_users),
                    "analyses": int(total_analyses),
                    "genuine": int(genuine_count),
                    "suspicious": int(suspicious_count),
                    "disagreements": int(disagreement_count),
                },
                "risk_distribution": [
                    {"name": "Low", "value": risk_counts["Low"]},
                    {"name": "Medium", "value": risk_counts["Medium"]},
                    {"name": "High", "value": risk_counts["High"]},
                ],
                "classification_distribution": [
                    {"name": "Genuine Job", "value": int(genuine_count)},
                    {"name": "Suspicious Job", "value": int(suspicious_count)},
                ],
                "top_indicators": [
                    {"indicator": label, "count": int(cnt)}
                    for label, cnt in indicator_counter.most_common(7)
                ],
                "daily_activity": daily_activity,
                "recent_activity": recent_activity,
            }
        )
    finally:
        db.close()
