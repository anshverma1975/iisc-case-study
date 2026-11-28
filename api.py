"""JSON REST API under /api. Protected endpoints need the Authentication-Token header."""
from functools import wraps

from flask import Blueprint, current_app, jsonify, request
from flask_security import auth_token_required, current_user

from models import db, User

api = Blueprint("api", __name__, url_prefix="/api")


def error(message, status=400):
    db.session.rollback()
    return jsonify({"error": message}), status


def body():
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else {}


def token_required(*roles):
    """Require a valid token and, if roles are given, one of those roles."""
    def decorator(f):
        @wraps(f)
        @auth_token_required
        def wrapped(*args, **kwargs):
            if roles and current_user.role not in roles:
                return error("You are not authorized to do that.", 403)
            return f(*args, **kwargs)
        return wrapped
    return decorator


def user_json(u):
    return {"id": u.id, "username": u.username, "name": u.name,
            "email": u.email, "role": u.role, "school": u.school}


def create_user(data):
    """Validate and create a researcher or staff account. Returns (user, error)."""
    fields = {k: str(data.get(k) or "").strip() for k in ("username", "email", "name", "role", "school")}
    password = str(data.get("password") or "")
    if not all([fields["username"], fields["email"], fields["name"], password]):
        return None, "username, email, name and password are required."
    if fields["role"] not in ("staff", "researcher"):
        return None, "role must be staff or researcher."
    if fields["role"] == "staff" and fields["school"] not in current_app.config["SCHOOLS"]:
        return None, "Please select a valid school."
    if fields["role"] != "staff":
        fields["school"] = None
    if User.query.filter_by(username=fields["username"]).first():
        return None, "That username is already taken."
    if User.query.filter_by(email=fields["email"]).first():
        return None, "That email is already registered."
    user = User(**fields)
    user.set_password(password)
    db.session.add(user)
    db.session.commit()
    return user, None


@api.post("/auth/register")
def register():
    user, message = create_user(body())
    if message:
        return error(message)
    return jsonify(user_json(user)), 201


@api.post("/auth/login")
def login():
    data = body()
    user = User.query.filter_by(username=str(data.get("username") or "").strip()).first()
    if user is None or not user.active or not user.check_password(str(data.get("password") or "")):
        return error("Invalid username or password.", 401)
    return jsonify({"token": user.get_auth_token(), "user": user_json(user)})


@api.get("/auth/me")
@token_required()
def me():
    return jsonify(user_json(current_user))
