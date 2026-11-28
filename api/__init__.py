"""JSON API routes for EduTracker."""

from flask import Blueprint, jsonify


api_bp = Blueprint("api", __name__)


@api_bp.get("/health")
def health():
    """Expose a small readiness endpoint for the frontend and deployment checks."""
    return jsonify({"status": "ok", "service": "edutracker-api"})
