"""SQLAlchemy ORM models for users, job_predictions, and revoked_tokens."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint("role IN ('user', 'admin')", name="chk_users_role"),
    )

    id = Column(Integer, primary_key=True, autoincrement=True)
    full_name = Column(String(120), nullable=False)
    email = Column(String(191), nullable=False, unique=True, index=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(20), nullable=False, default="user")
    created_at = Column(DateTime, nullable=False, default=utcnow)
    updated_at = Column(DateTime, nullable=False, default=utcnow, onupdate=utcnow)

    predictions = relationship(
        "JobPrediction",
        back_populates="user",
        cascade="all, delete-orphan",
        lazy="dynamic",
    )
    revoked_tokens = relationship(
        "RevokedToken",
        back_populates="user",
        cascade="all, delete-orphan",
        lazy="dynamic",
    )

    def to_public_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "full_name": self.full_name,
            "email": self.email,
            "role": self.role,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class JobPrediction(Base):
    __tablename__ = "job_predictions"
    __table_args__ = (
        CheckConstraint("prediction_class IN (0, 1)", name="chk_job_predictions_class"),
        CheckConstraint("risk_score >= 0 AND risk_score <= 100", name="chk_job_predictions_risk_score"),
        CheckConstraint("risk_category IN ('Low', 'Medium', 'High')", name="chk_job_predictions_risk_category"),
    )

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)

    # Submitted job posting details
    job_title = Column(String(255), nullable=False)
    company_name = Column(String(255), nullable=True)
    company_profile = Column(Text, nullable=True)
    description = Column(Text, nullable=False)
    qualifications = Column(Text, nullable=True)
    salary_range = Column(String(120), nullable=True)
    employment_type = Column(String(80), nullable=True)
    experience = Column(String(100), nullable=True)
    location = Column(String(180), nullable=True)
    application_method = Column(String(255), nullable=True)

    # Model + Rule output
    classification = Column(String(32), nullable=False, index=True)
    prediction_class = Column(Integer, nullable=False)
    decision_score = Column(Float, nullable=False)
    risk_score = Column(Integer, nullable=False)
    risk_category = Column(String(16), nullable=False, index=True)
    model_component = Column(Integer, nullable=False, default=0)
    rule_component = Column(Integer, nullable=False, default=0)
    has_disagreement = Column(Boolean, nullable=False, default=False)
    disagreement_message = Column(Text, nullable=True)
    indicators_json = Column(JSON, nullable=False)
    explanation = Column(Text, nullable=False)
    created_at = Column(DateTime, nullable=False, default=utcnow, index=True)

    user = relationship("User", back_populates="predictions")

    def to_summary_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "user_id": self.user_id,
            "job_title": self.job_title,
            "company_name": self.company_name or "",
            "location": self.location or "",
            "employment_type": self.employment_type or "",
            "classification": self.classification,
            "risk_score": self.risk_score,
            "risk_category": self.risk_category,
            "has_disagreement": bool(self.has_disagreement),
            "triggered_count": sum(1 for item in (self.indicators_json or []) if item.get("triggered")),
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }

    def to_detail_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "user_id": self.user_id,
            "job_summary": {
                "title": self.job_title,
                "company_name": self.company_name or "",
                "company_profile": self.company_profile or "",
                "description": self.description,
                "qualifications": self.qualifications or "",
                "salary_range": self.salary_range or "",
                "employment_type": self.employment_type or "",
                "experience": self.experience or "",
                "location": self.location or "",
                "application_method": self.application_method or "",
            },
            "classification": self.classification,
            "prediction_class": self.prediction_class,
            "decision_score": round(float(self.decision_score), 4),
            "is_calibrated": False,
            "confidence_percentage": None,
            "risk_score": self.risk_score,
            "risk_category": self.risk_category,
            "is_probability": False,
            "score_breakdown": {
                "model_component": self.model_component,
                "model_max": 50,
                "rule_component": self.rule_component,
                "rule_max": 50,
                "formula": (
                    "risk_score = min(100, round(clip((svm_decision_score + 1.2) / 2.4, 0, 1) * 50) + "
                    "min(50, sum(triggered_indicator_weights))). "
                    "Heuristic index only — NOT a calibrated probability."
                ),
            },
            "disagreement": {
                "has_disagreement": bool(self.has_disagreement),
                "message": self.disagreement_message or "",
            },
            "indicators": self.indicators_json or [],
            "explanation": self.explanation,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class RevokedToken(Base):
    __tablename__ = "revoked_tokens"

    id = Column(Integer, primary_key=True, autoincrement=True)
    jti = Column(String(64), nullable=False, unique=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    expires_at = Column(DateTime, nullable=False, index=True)
    revoked_at = Column(DateTime, nullable=False, default=utcnow)

    user = relationship("User", back_populates="revoked_tokens")
