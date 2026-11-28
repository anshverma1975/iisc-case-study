"""Registration and token login endpoints."""

from flask import Blueprint, current_app, jsonify, request
from flask_security import current_user
from sqlalchemy import or_

from api.common import api_error, ensure_security_role, normalized_email, security_datastore, token_roles, user_payload
from models import User, db


auth_bp = Blueprint("api_auth", __name__)


@auth_bp.post("/register")
def register():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return api_error("Send a JSON object.")

    username = str(data.get("username", "")).strip()
    email = normalized_email(data.get("email"))
    name = str(data.get("name", "")).strip()
    password = data.get("password", "")
    role = str(data.get("role", "staff")).strip().lower()
    school = str(data.get("school", "")).strip() or None

    if not username or not email or not name or not isinstance(password, str):
        return api_error("Username, email, name, and password are required.")
    if not 3 <= len(username) <= 80 or len(email) > 120 or len(name) > 120:
        return api_error("Username must be 3–80 characters; email and name must be at most 120 characters.")
    if len(password) < 10:
        return api_error("Password must be at least 10 characters long.")
    if role not in {"staff", "researcher"}:
        return api_error("Registration is limited to staff and researcher accounts.", 403)
    if role == "staff" and school not in current_app.config["SCHOOLS"]:
        return api_error("Choose a valid school for staff registration.")
    if role == "researcher":
        school = None
    if User.query.filter(or_(User.username == username, User.email == email)).first():
        return api_error("That username or email is already registered.", 409)

    user = User(username=username, email=email, name=name, role=role, school=school)
    user.set_password(password)
    ensure_security_role(user)
    db.session.add(user)
    db.session.commit()

    token = security_datastore().get_auth_token(user)
    lifetime = int(current_app.config["SECURITY_TOKEN_MAX_AGE"].total_seconds())
    return jsonify({"access_token": token, "token_type": "Authentication-Token", "expires_in": lifetime, "user": user_payload(user)}), 201


@auth_bp.post("/login")
def login():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return api_error("Send a JSON object.")
    identity = str(data.get("username", data.get("email", ""))).strip()
    password = data.get("password", "")
    if not identity or not isinstance(password, str):
        return api_error("Username or email and password are required.")

    user = User.query.filter(or_(User.username == identity, User.email == identity.lower())).first()
    if user is None or not user.active or not user.check_password(password):
        return api_error("Invalid username/email or password.", 401)
    db.session.commit()  # Persist password-hash upgrades, if the account used a legacy hash.
    token = security_datastore().get_auth_token(user)
    lifetime = current_app.config["SECURITY_TOKEN_MAX_AGE"].total_seconds()
    return jsonify({"access_token": token, "token_type": "Authentication-Token", "expires_in": int(lifetime), "user": user_payload(user)})


@auth_bp.get("/me")
@token_roles()
def me():
    return jsonify({"user": user_payload(current_user)})


@auth_bp.post("/logout")
@token_roles()
def logout():
    # Flask-Security tokens are signed and stateless; rotating this value revokes all of them.
    security_datastore().set_uniquifier(current_user)
    db.session.commit()
    return jsonify({"message": "Signed out. Existing tokens for this account are invalid."})
