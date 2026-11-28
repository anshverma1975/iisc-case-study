"""Shared authentication, authorization, and response helpers for the API."""

from functools import wraps
from datetime import datetime

from flask import current_app, jsonify
from email_validator import EmailNotValidError, validate_email
from flask_security import auth_required, current_user

from models import Role


def api_error(message, status=400):
    return jsonify({"error": message}), status


def ensure_security_role(user):
    """Keep Flask-Security's role relation aligned with EduTracker's role field."""
    role = Role.query.filter_by(name=user.role).first()
    if role is None:
        role = Role(name=user.role, description=f"EduTracker {user.role} role")
    if role not in user.roles:
        user.roles.append(role)


def token_roles(*allowed_roles):
    """Require a valid Flask-Security token and one of the given EduTracker roles."""
    def decorate(view):
        @auth_required("token")
        @wraps(view)
        def wrapped(*args, **kwargs):
            if allowed_roles and current_user.role not in allowed_roles:
                return api_error("You do not have permission to perform this action.", 403)
            return view(*args, **kwargs)

        return wrapped

    return decorate


def security_datastore():
    return current_app.extensions["security"].datastore


def user_payload(user):
    return {
        "id": user.id,
        "username": user.username,
        "email": user.email,
        "name": user.name,
        "role": user.role,
        "school": user.school,
        "active": bool(user.active),
    }


def normalized_email(value):
    try:
        return validate_email(value, check_deliverability=False).normalized
    except (EmailNotValidError, TypeError):
        return None


def valid_time(value):
    if not isinstance(value, str):
        return False
    try:
        return datetime.strptime(value, "%H:%M").strftime("%H:%M") == value
    except ValueError:
        return False


def valid_time_range(start, end):
    if not valid_time(start) or not valid_time(end):
        return False
    return datetime.strptime(start, "%H:%M") < datetime.strptime(end, "%H:%M")
