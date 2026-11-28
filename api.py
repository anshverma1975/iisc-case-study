"""JSON REST API under /api. Protected endpoints need the Authentication-Token header."""
import csv
import io
import re
from datetime import date, datetime, timedelta
from functools import wraps

from flask import Blueprint, Response, current_app, jsonify, request
from flask_security import auth_token_required, current_user

from models import db, User, SessionLog, SessionPhoto, Schedule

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
        return None, "All fields are required."
    if data.get("confirm_password") and password != data["confirm_password"]:
        return None, "Passwords do not match."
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


# ---------- Session logs ----------

BOOL_FIELDS = ("feedback_sheets_collected", "supervisor_present", "technical_issue",
               "issue_resolved", "called_superadmin")
TEXT_FIELDS = ("notes", "issue_description", "student_feedback_1",
               "student_feedback_2", "student_feedback_3")


def log_json(log):
    data = {k: getattr(log, k) for k in ("id", "school", "start_time", "end_time", "headcount",
            "engagement", "session_type", "time_lost_minutes", "created_by",
            *BOOL_FIELDS, *TEXT_FIELDS)}
    data["date"] = log.date.isoformat()
    return data


PHOTO_PATTERN = re.compile(r"^data:image/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+/=]+$")


def filtered_logs():
    """Logs visible to the current user, narrowed by the optional query filters."""
    query = school_scoped(SessionLog.query, SessionLog)
    if request.args.get("school"):
        query = query.filter(SessionLog.school == request.args["school"])
    start = parse_date(request.args.get("start_date"))
    end = parse_date(request.args.get("end_date"))
    if start:
        query = query.filter(SessionLog.date >= start)
    if end:
        query = query.filter(SessionLog.date <= end)
    return query.order_by(SessionLog.date.desc())


def parse_date(value):
    try:
        return date.fromisoformat(str(value))
    except ValueError:
        return None


def parse_time(value):
    try:
        return datetime.strptime(str(value), "%H:%M").strftime("%H:%M")
    except ValueError:
        return None


def school_scoped(query, model):
    """Staff only ever see their own school."""
    if current_user.role == "staff":
        return query.filter(model.school == current_user.school)
    return query


def find(model, item_id):
    return school_scoped(model.query.filter(model.id == item_id), model).first()


def apply_log(log, data):
    """Copy the supplied fields onto a log. Returns an error message or None."""
    if "date" in data:
        log.date = parse_date(data["date"])
    for key in ("start_time", "end_time"):
        if key in data:
            setattr(log, key, parse_time(data[key]))
    for key in ("headcount", "engagement"):
        if key in data:
            value = data[key]
            setattr(log, key, value if type(value) is int else None)
    for key in BOOL_FIELDS:
        if key in data:
            setattr(log, key, data[key] is True)
    for key in TEXT_FIELDS + ("session_type",):
        if key in data:
            setattr(log, key, str(data[key] or ""))
    if "time_lost_minutes" in data:
        value = data["time_lost_minutes"]
        log.time_lost_minutes = value if type(value) is int else None
    if not log.date or not log.start_time or not log.end_time:
        return "date (YYYY-MM-DD), start_time and end_time (HH:MM) are required."
    if log.headcount is None or log.headcount < 0:
        return "headcount must be a number, 0 or more."
    if log.engagement is None or not 0 <= log.engagement <= 100:
        return "engagement must be a number from 0 to 100."
    if not log.technical_issue:
        log.issue_description = None
        log.time_lost_minutes = None
        log.issue_resolved = False
        log.called_superadmin = False
    if data.get("photo"):
        if not PHOTO_PATTERN.match(str(data["photo"])):
            return "Please upload a valid image file."
        log.session_start_photo_data = data["photo"]
    return None


@api.get("/sessions")
@token_required()
def list_sessions():
    return jsonify([log_json(x) for x in filtered_logs().all()])


@api.get("/sessions/<int:item_id>")
@token_required()
def get_session(item_id):
    log = find(SessionLog, item_id)
    if not log:
        return error("Not found.", 404)
    return jsonify({**log_json(log), "photo": log.session_start_photo_data})


@api.post("/sessions")
@token_required("staff", "superadmin")
def create_session():
    data = body()
    today = date.today()
    if current_user.role == "staff":
        school = current_user.school
        if SessionLog.query.filter_by(created_by=current_user.id, date=today).first():
            return error("You have already logged a session for today.", 409)
        scheduled = Schedule.query.filter_by(
            school=school, status="accepted", proposed_date=today
        ).first()
        if not scheduled and data.get("resuming") is not True:
            return error("No session scheduled for today.")
        data = {**data, "date": today.isoformat()}
    else:
        school = data.get("school")
    if school not in current_app.config["SCHOOLS"]:
        return error("Please select a valid school.")
    if not data.get("photo"):
        return error("Session start photo is required.")
    log = SessionLog(school=school, created_by=current_user.id)
    message = apply_log(log, data)
    if message:
        return error(message)
    db.session.add(log)
    db.session.commit()
    return jsonify(log_json(log)), 201


@api.put("/sessions/<int:item_id>")
@token_required("superadmin")
def update_session(item_id):
    log = find(SessionLog, item_id)
    if not log:
        return error("Not found.", 404)
    data = body()
    if "school" in data:
        if data["school"] not in current_app.config["SCHOOLS"]:
            return error("Please select a valid school.")
        log.school = data["school"]
    with db.session.no_autoflush:
        message = apply_log(log, data)
    if message:
        return error(message)
    db.session.commit()
    return jsonify(log_json(log))


@api.delete("/sessions/<int:item_id>")
@token_required("superadmin")
def delete_session(item_id):
    log = find(SessionLog, item_id)
    if not log:
        return error("Not found.", 404)
    SessionPhoto.query.filter_by(session_log_id=log.id).delete()
    db.session.delete(log)
    db.session.commit()
    return "", 204


# ---------- Schedule proposals ----------

def schedule_json(s):
    return {"id": s.id, "school": s.school, "date": s.proposed_date.isoformat(),
            "start_time": s.start_time, "end_time": s.end_time, "topic": s.topic,
            "session_type": s.session_type, "status": s.status, "proposed_by": s.proposed_by,
            "proposer": s.proposer.name if s.proposer else None,
            "proposer_role": s.proposer.role if s.proposer else None,
            "can_cancel": can_cancel(s)}


def starts_at(item):
    try:
        return datetime.combine(item.proposed_date,
                                datetime.strptime(item.start_time, "%H:%M").time())
    except (TypeError, ValueError):
        return None


def can_cancel(item):
    start = starts_at(item)
    return bool(item.status == "pending" and item.proposed_by == current_user.id
                and start and start - datetime.now() > timedelta(hours=3))


def auto_reject_expired_proposals():
    """Mark pending proposals whose start time has already passed as rejected."""
    for item in Schedule.query.filter_by(status="pending").all():
        start = starts_at(item)
        if start and start < datetime.now():
            item.status = "rejected"
    db.session.commit()


def apply_schedule(item, data):
    """Copy the supplied fields onto a proposal. Returns an error message or None."""
    if "date" in data:
        item.proposed_date = parse_date(data["date"])
    for key in ("start_time", "end_time"):
        if key in data:
            setattr(item, key, parse_time(data[key]))
    if "topic" in data:
        item.topic = str(data["topic"] or "").strip() or None
    if "session_type" in data:
        item.session_type = "experiment" if data["session_type"] == "experiment" else "normal"
    if not item.proposed_date or not item.start_time or not item.end_time:
        return "date (YYYY-MM-DD), start_time and end_time (HH:MM) are required."
    if item.end_time <= item.start_time:
        return "End time must be after start time."
    today = date.today()
    if current_user.role == "staff" and not (
        today + timedelta(days=1) <= item.proposed_date <= today + timedelta(days=7)
    ):
        return "Session date must be between 1 and 7 days from today."
    overlap = Schedule.query.filter(
        Schedule.school == item.school,
        Schedule.proposed_date == item.proposed_date,
        Schedule.status.in_(["pending", "accepted"]),
        Schedule.start_time < item.end_time,
        Schedule.end_time > item.start_time,
    )
    if item.id:
        overlap = overlap.filter(Schedule.id != item.id)
    if overlap.first():
        return "A proposal already exists for an overlapping time on that date."
    return None


def may_edit(item):
    return current_user.role == "superadmin" or item.proposed_by == current_user.id


@api.get("/schedules")
@token_required()
def list_schedules():
    auto_reject_expired_proposals()
    query = school_scoped(Schedule.query, Schedule)
    if request.args.get("school"):
        query = query.filter(Schedule.school == request.args["school"])
    items = query.order_by(Schedule.proposed_date.desc()).all()
    return jsonify([schedule_json(x) for x in items])


@api.get("/schedules/<int:item_id>")
@token_required()
def get_schedule(item_id):
    item = find(Schedule, item_id)
    return jsonify(schedule_json(item)) if item else error("Not found.", 404)


@api.post("/schedules")
@token_required("staff", "superadmin")
def create_schedule():
    data = body()
    school = current_user.school if current_user.role == "staff" else data.get("school")
    if school not in current_app.config["SCHOOLS"]:
        return error("Please select a valid school.")
    item = Schedule(school=school, proposed_by=current_user.id, status="pending",
                    session_type="normal")
    with db.session.no_autoflush:
        message = apply_schedule(item, data)
    if message:
        return error(message)
    db.session.add(item)
    db.session.commit()
    return jsonify(schedule_json(item)), 201


@api.put("/schedules/<int:item_id>")
@token_required("staff", "superadmin")
def update_schedule(item_id):
    item = find(Schedule, item_id)
    if not item:
        return error("Not found.", 404)
    if not may_edit(item):
        return error("You can only edit your own proposals.", 403)
    if item.status != "pending":
        return error("Only pending proposals can be edited.")
    with db.session.no_autoflush:
        message = apply_schedule(item, body())
    if message:
        return error(message)
    db.session.commit()
    return jsonify(schedule_json(item))


@api.post("/schedules/<int:item_id>/<any(accept, reject):action>")
@token_required("staff", "superadmin")
def resolve_schedule(item_id, action):
    item = find(Schedule, item_id)
    if not item:
        return error("Not found.", 404)
    # Same rule as the web pages: staff answer superadmin requests and vice versa.
    from_admin = item.proposer.role == "superadmin"
    if item.proposed_by == current_user.id or from_admin != (current_user.role == "staff"):
        return error("You are not authorized to respond to that proposal.", 403)
    if item.status != "pending":
        return error("This proposal has already been resolved.")
    item.status = "accepted" if action == "accept" else "rejected"
    item.resolved_by = current_user.id
    db.session.commit()
    return jsonify(schedule_json(item))


@api.post("/schedules/<int:item_id>/cancel")
@token_required("staff")
def cancel_schedule(item_id):
    item = find(Schedule, item_id)
    if not item:
        return error("Not found.", 404)
    if item.proposed_by != current_user.id:
        return error("You are not authorized to cancel that proposal.", 403)
    if item.status != "pending":
        return error("Only pending proposals can be cancelled.")
    if not can_cancel(item):
        return error("Proposals can only be cancelled more than 3 hours before the start time.")
    item.status = "cancelled"
    db.session.commit()
    return jsonify(schedule_json(item))


@api.delete("/schedules/<int:item_id>")
@token_required("staff", "superadmin")
def delete_schedule(item_id):
    item = find(Schedule, item_id)
    if not item:
        return error("Not found.", 404)
    if not may_edit(item):
        return error("You can only delete your own proposals.", 403)
    if current_user.role == "staff" and item.status == "accepted":
        return error("Accepted sessions can only be deleted by the superadmin.", 403)
    db.session.delete(item)
    db.session.commit()
    return "", 204


# ---------- Users (superadmin) ----------

@api.get("/users")
@token_required("superadmin")
def list_users():
    return jsonify([user_json(u) for u in User.query.order_by(User.role, User.name).all()])


@api.post("/users")
@token_required("superadmin")
def add_user():
    user, message = create_user(body())
    if message:
        return error(message)
    return jsonify(user_json(user)), 201


@api.put("/users/<int:user_id>")
@token_required("superadmin")
def update_user(user_id):
    user = db.session.get(User, user_id)
    if not user:
        return error("Not found.", 404)
    data = body()
    for key in ("name", "email"):
        if key in data:
            value = str(data[key] or "").strip()
            if not value:
                return error(f"{key} cannot be empty.")
            if key == "email" and User.query.filter(User.email == value, User.id != user.id).first():
                return error("That email is already registered.")
            setattr(user, key, value)
    if "school" in data and user.role == "staff":
        if data["school"] not in current_app.config["SCHOOLS"]:
            return error("Please select a valid school.")
        user.school = data["school"]
    db.session.commit()
    return jsonify(user_json(user))


@api.delete("/users/<int:user_id>")
@token_required("superadmin")
def delete_user(user_id):
    user = db.session.get(User, user_id)
    if not user:
        return error("Not found.", 404)
    if user.id == current_user.id:
        return error("You cannot delete your own account.")
    if (SessionLog.query.filter_by(created_by=user.id).first()
            or Schedule.query.filter((Schedule.proposed_by == user.id)
                                     | (Schedule.resolved_by == user.id)).first()):
        return error("This user has session records and cannot be deleted.", 409)
    db.session.delete(user)
    db.session.commit()
    return "", 204


# ---------- Dashboards and reports ----------

def current_week(query):
    today = date.today()
    monday = today - timedelta(days=today.weekday())
    return query.filter(SessionLog.date >= monday, SessionLog.date <= monday + timedelta(days=6))


def average_engagement(logs):
    return round(sum(x.engagement for x in logs) / len(logs)) if logs else 0


@api.get("/dashboard")
@token_required()
def dashboard():
    if current_user.role == "superadmin":
        auto_reject_expired_proposals()
    today = date.today()
    staff = current_user.role == "staff"
    week = current_week(school_scoped(SessionLog.query, SessionLog)).all()
    if staff:
        sent = Schedule.query.filter_by(proposed_by=current_user.id, status="pending").count()
        incoming = (Schedule.query.join(User, Schedule.proposed_by == User.id)
                    .filter(Schedule.school == current_user.school,
                            Schedule.status == "pending", User.role == "superadmin").count())
        pending = sent + incoming
    else:
        pending = Schedule.query.filter_by(status="pending").count()
    recent = (school_scoped(SessionLog.query, SessionLog)
              .order_by(SessionLog.date.desc()).limit(5 if staff else 10).all())
    result = {
        "stats": {"sessions_this_week": len(week), "avg_engagement": average_engagement(week),
                  "tech_issues": sum(1 for x in week if x.technical_issue),
                  "pending_proposals": pending},
        "recent_logs": [log_json(x) for x in recent],
    }
    if staff:
        accepted = Schedule.query.filter_by(school=current_user.school, status="accepted")
        upcoming = (accepted.filter(Schedule.proposed_date >= today)
                    .order_by(Schedule.proposed_date.asc()).first())
        scheduled = accepted.filter(Schedule.proposed_date == today).first()
        result["upcoming"] = schedule_json(upcoming) if upcoming else None
        result["schedule_today"] = schedule_json(scheduled) if scheduled else None
        result["already_logged_today"] = SessionLog.query.filter_by(
            created_by=current_user.id, date=today).first() is not None
    return jsonify(result)


@api.get("/upcoming")
@token_required("staff", "superadmin")
def upcoming_sessions():
    auto_reject_expired_proposals()
    today = date.today()
    query = school_scoped(Schedule.query.filter(
        Schedule.status == "accepted", Schedule.proposed_date >= today), Schedule)
    if request.args.get("school"):
        query = query.filter(Schedule.school == request.args["school"])
    logged = {(x.school, x.date) for x in SessionLog.query.all()}
    return jsonify([
        {**schedule_json(x), "is_today": x.proposed_date == today,
         "already_logged": (x.school, x.proposed_date) in logged}
        for x in query.order_by(Schedule.proposed_date.asc()).all()
    ])


@api.get("/staff")
@token_required("researcher")
def staff_activity():
    cutoff = date.today() - timedelta(days=30)
    return jsonify([
        {**user_json(u), "active": SessionLog.query.filter(
            SessionLog.created_by == u.id, SessionLog.date >= cutoff).first() is not None}
        for u in User.query.filter_by(role="staff").order_by(User.school).all()
    ])


@api.get("/schools")
@token_required("researcher")
def school_summaries():
    summaries = []
    for school in current_app.config["SCHOOLS"]:
        coordinator = User.query.filter_by(role="staff", school=school).first()
        week = current_week(SessionLog.query.filter(SessionLog.school == school)).all()
        summaries.append({"school": school,
                          "coordinator": coordinator.name if coordinator else "Unassigned",
                          "sessions_this_week": len(week),
                          "avg_engagement": average_engagement(week)})
    return jsonify(summaries)


@api.get("/export")
@token_required("superadmin")
def export_csv():
    def safe(text):
        text = (text or "").replace("\n", " ")
        # stop spreadsheet apps from running a note as a formula
        return "'" + text if text.startswith(("=", "+", "-", "@")) else text

    def yes(flag):
        return "Yes" if flag else "No"

    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(["Date", "School", "Start Time", "End Time", "Headcount", "Engagement",
                     "Session Type", "Supervisor Present", "Technical Issue",
                     "Feedback Collected", "Notes"])
    for x in filtered_logs().all():
        writer.writerow([x.date.isoformat(), x.school, x.start_time, x.end_time, x.headcount,
                         x.engagement, x.session_type, yes(x.supervisor_present),
                         yes(x.technical_issue), yes(x.feedback_sheets_collected), safe(x.notes)])
    return Response(buffer.getvalue(), mimetype="text/csv", headers={
        "Content-Disposition": "attachment; filename=session_logs.csv"})
