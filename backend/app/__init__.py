"""Flask application factory for JobShield API."""

from __future__ import annotations

from flask import Flask, jsonify
from flask_cors import CORS
from sqlalchemy import text

from app.config import Config
from app.database import SessionLocal, init_db
from ml.predictor import predictor
from routes.admin_routes import admin_bp
from routes.auth_routes import auth_bp
from routes.history_routes import history_bp
from routes.prediction_routes import prediction_bp


def create_app() -> Flask:
    app = Flask(__name__)
    app.config["SECRET_KEY"] = Config.SECRET_KEY

    CORS(
        app,
        resources={r"/api/*": {"origins": Config.CORS_ORIGINS}},
        supports_credentials=False,
        allow_headers=["Content-Type", "Authorization"],
        methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    )

    # Register blueprints
    app.register_blueprint(auth_bp)
    app.register_blueprint(prediction_bp)
    app.register_blueprint(history_bp)
    app.register_blueprint(admin_bp)

    @app.get("/api/health")
    def health():
        db_ok = False
        db_error = None
        db = SessionLocal()
        try:
            db.execute(text("SELECT 1"))
            db_ok = True
        except Exception as exc:
            db_error = str(exc)
        finally:
            db.close()

        dialect = "mysql" if Config.DATABASE_URL.startswith("mysql") else "sqlite"
        return jsonify(
            {
                "status": "ok" if (db_ok and predictor.is_ready()) else "degraded",
                "model_ready": predictor.is_ready(),
                "database_connected": db_ok,
                "database_dialect": dialect,
                "database_error": db_error,
            }
        )

    @app.get("/api/model/info")
    def model_info():
        metrics = predictor.get_metrics()
        if not metrics:
            return jsonify({"error": "Model evaluation metrics are not available yet."}), 404
        return jsonify(metrics)

    @app.errorhandler(404)
    def handle_404(_err):
        return jsonify({"error": "Endpoint not found."}), 404

    @app.errorhandler(405)
    def handle_405(_err):
        return jsonify({"error": "HTTP method not allowed."}), 405

    @app.errorhandler(500)
    def handle_500(_err):
        return jsonify({"error": "An unexpected internal server error occurred."}), 500

    # Initialize schema tables safely if DB is reachable
    try:
        init_db()
    except Exception as exc:
        print(f"[JobShield] Warning: Could not initialize DB tables on startup: {exc}")

    return app
