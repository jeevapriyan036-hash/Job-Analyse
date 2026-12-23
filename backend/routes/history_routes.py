"""History routes: list, view detail, and delete user's own prediction records."""

from __future__ import annotations

from flask import Blueprint, g, jsonify, request

from app.database import SessionLocal
from app.models import JobPrediction
from services.auth_service import login_required
from services.explanation_service import VERIFICATION_CHECKLIST

history_bp = Blueprint("history", __name__, url_prefix="/api/history")


@history_bp.get("")
@login_required
def list_history():
    classification_filter = (request.args.get("classification") or "").strip()
    risk_filter = (request.args.get("risk_category") or "").strip()
    search = (request.args.get("q") or "").strip()

    db = SessionLocal()
    try:
        query = db.query(JobPrediction).filter(JobPrediction.user_id == g.current_user.id)

        if classification_filter in ("Genuine Job", "Suspicious Job"):
            query = query.filter(JobPrediction.classification == classification_filter)
        if risk_filter in ("Low", "Medium", "High"):
            query = query.filter(JobPrediction.risk_category == risk_filter)
        if search:
            like = f"%{search}%"
            query = query.filter(
                JobPrediction.job_title.ilike(like) | JobPrediction.company_name.ilike(like)
            )

        records = query.order_by(JobPrediction.created_at.desc(), JobPrediction.id.desc()).all()
        return jsonify(
            {
                "count": len(records),
                "items": [r.to_summary_dict() for r in records],
            }
        )
    finally:
        db.close()


@history_bp.get("/<int:prediction_id>")
@login_required
def get_history_detail(prediction_id: int):
    db = SessionLocal()
    try:
        record = db.query(JobPrediction).filter_by(id=prediction_id).first()
        if record is None:
            return jsonify({"error": "Analysis record not found."}), 404
        if record.user_id != g.current_user.id:
            return jsonify({"error": "You do not have permission to access this record."}), 403

        detail = record.to_detail_dict()
        detail["verification_advice"] = VERIFICATION_CHECKLIST
        return jsonify(detail)
    finally:
        db.close()


@history_bp.delete("/<int:prediction_id>")
@login_required
def delete_history(prediction_id: int):
    db = SessionLocal()
    try:
        record = db.query(JobPrediction).filter_by(id=prediction_id).first()
        if record is None:
            return jsonify({"error": "Analysis record not found."}), 404
        if record.user_id != g.current_user.id:
            return jsonify({"error": "You do not have permission to delete this record."}), 403

        db.delete(record)
        db.commit()
        return jsonify({"message": "Analysis record deleted successfully.", "id": prediction_id})
    finally:
        db.close()
