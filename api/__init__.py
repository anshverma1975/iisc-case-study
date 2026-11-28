"""JSON API routes for EduTracker."""

from flask import Blueprint, jsonify


api_bp = Blueprint("api", __name__)


@api_bp.get("/health")
def health():
    """Expose a small readiness endpoint for the frontend and deployment checks."""
    return jsonify({"status": "ok", "service": "edutracker-api"})


from .auth import auth_bp
from .schedules import schedules_bp
from .sessions import sessions_bp
from .users import users_bp

api_bp.register_blueprint(auth_bp, url_prefix="/auth")
api_bp.register_blueprint(sessions_bp, url_prefix="/sessions")
api_bp.register_blueprint(schedules_bp, url_prefix="/schedules")
api_bp.register_blueprint(users_bp, url_prefix="/users")
