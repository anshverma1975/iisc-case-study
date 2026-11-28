"""Superadmin-only user CRUD endpoints."""

from flask import Blueprint, jsonify, request
from flask_security import current_user
from sqlalchemy import or_

from api.common import api_error, ensure_security_role, normalized_email, security_datastore, token_roles, user_payload
from config import Config
from models import Schedule, SessionLog, User, db


users_bp = Blueprint("api_users", __name__)


@users_bp.get("")
@token_roles("superadmin")
def list_users():
    users = User.query.order_by(User.role.asc(), User.name.asc()).all()
    return jsonify({"items": [user_payload(user) for user in users], "count": len(users)})


@users_bp.get("/<int:user_id>")
@token_roles("superadmin")
def get_user(user_id):
    user = db.session.get(User, user_id)
    return api_error("User not found.", 404) if user is None else jsonify({"user": user_payload(user)})


@users_bp.post("")
@token_roles("superadmin")
def create_user():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return api_error("Send a JSON object.")
    username = str(data.get("username", "")).strip()
    email = normalized_email(data.get("email"))
    name = str(data.get("name", "")).strip()
    role = str(data.get("role", "")).strip().lower()
    password = data.get("password", "")
    school = str(data.get("school", "")).strip() or None
    if not username or not email or not name or not isinstance(password, str):
        return api_error("Username, email, name, and password are required.")
    if not 3 <= len(username) <= 80 or len(email) > 120 or len(name) > 120:
        return api_error("Username must be 3–80 characters; email and name must be at most 120 characters.")
    if len(password) < 10:
        return api_error("Password must be at least 10 characters long.")
    if role not in {"staff", "researcher"}:
        return api_error("Superadmin accounts cannot be created through this endpoint.", 403)
    if role == "staff" and school not in Config.SCHOOLS:
        return api_error("Choose a valid school for staff accounts.")
    if role == "researcher":
        school = None
    if User.query.filter(or_(User.username == username, User.email == email)).first():
        return api_error("That username or email is already registered.", 409)
    user = User(username=username, email=email, name=name, role=role, school=school)
    user.set_password(password)
    ensure_security_role(user)
    db.session.add(user)
    db.session.commit()
    return jsonify({"user": user_payload(user)}), 201


@users_bp.patch("/<int:user_id>")
@token_roles("superadmin")
def update_user(user_id):
    user = db.session.get(User, user_id)
    if user is None:
        return api_error("User not found.", 404)
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return api_error("Send a JSON object.")

    new_role = data.get("role", user.role)
    if not isinstance(new_role, str) or new_role not in {"staff", "researcher", "superadmin"}:
        return api_error("Choose a valid role.")
    if new_role == "superadmin" and user.role != "superadmin":
        return api_error("Superadmin privileges are managed through the bootstrap account.", 403)
    if user.role == "superadmin" and new_role != "superadmin":
        return api_error("Superadmin role changes are not allowed through this endpoint.", 403)
    new_school = data.get("school", user.school)
    if new_role == "staff" and new_school not in Config.SCHOOLS:
        return api_error("Choose a valid school for staff accounts.")

    for field in ("username", "email"):
        if field in data:
            value = str(data[field]).strip()
            if field == "email":
                value = normalized_email(value)
            if field == "username" and not 3 <= len(value or "") <= 80:
                return api_error("Username must be 3–80 characters.")
            if field == "email" and (not value or len(value) > 120):
                return api_error("Provide a valid email address of at most 120 characters.")
            duplicate = User.query.filter(getattr(User, field) == value, User.id != user.id).first()
            if not value or duplicate:
                return api_error(f"That {field} is empty or already in use.", 409)
            setattr(user, field, value)
    if "name" in data:
        name = str(data["name"]).strip()
        if not name or len(name) > 120:
            return api_error("name is required and must be at most 120 characters.")
        user.name = name
    if "role" in data and new_role != user.role:
        user.roles.clear()
        user.role = new_role
        ensure_security_role(user)
        user.school = new_school if new_role == "staff" else None
    elif user.role == "staff" and "school" in data:
        if new_school not in Config.SCHOOLS:
            return api_error("Choose a valid school for staff accounts.")
        user.school = new_school
    if "active" in data:
        if not isinstance(data["active"], bool):
            return api_error("active must be true or false.")
        if user.id == current_user.id and not data["active"]:
            return api_error("You cannot deactivate your own account.", 403)
        user.active = data["active"]
        if not user.active:
            security_datastore().set_uniquifier(user)
    if "password" in data:
        password = data["password"]
        if not isinstance(password, str) or len(password) < 10:
            return api_error("Password must be at least 10 characters long.")
        user.set_password(password)
        security_datastore().set_uniquifier(user)

    db.session.commit()
    return jsonify({"user": user_payload(user)})


@users_bp.delete("/<int:user_id>")
@token_roles("superadmin")
def delete_user(user_id):
    user = db.session.get(User, user_id)
    if user is None:
        return api_error("User not found.", 404)
    if user.id == current_user.id:
        return api_error("You cannot delete your own account.", 403)
    has_session_logs = SessionLog.query.filter_by(created_by=user.id).first() is not None
    has_schedules = Schedule.query.filter(
        or_(Schedule.proposed_by == user.id, Schedule.resolved_by == user.id)
    ).first() is not None
    if has_session_logs or has_schedules:
        return api_error("This user has activity history. Deactivate the account instead.", 409)
    db.session.delete(user)
    db.session.commit()
    return "", 204
