"""Role-scoped CRUD endpoints for session logs."""

from datetime import datetime

from flask import Blueprint, jsonify, request
from flask_security import current_user

from api.common import api_error, token_roles
from config import Config
from models import SessionLog, db


sessions_bp = Blueprint("api_sessions", __name__)
WRITABLE_FIELDS = {
    "start_time", "end_time", "headcount", "engagement", "session_type", "notes",
    "feedback_sheets_collected", "supervisor_present", "technical_issue",
    "issue_description", "time_lost_minutes", "issue_resolved", "called_superadmin",
    "student_feedback_1", "student_feedback_2", "student_feedback_3",
}
BOOL_FIELDS = {
    "feedback_sheets_collected", "supervisor_present", "technical_issue",
    "issue_resolved", "called_superadmin",
}


def session_payload(log):
    return {
        "id": log.id,
        "school": log.school,
        "date": log.date.isoformat(),
        "start_time": log.start_time,
        "end_time": log.end_time,
        "headcount": log.headcount,
        "engagement": log.engagement,
        "session_type": log.session_type,
        "notes": log.notes,
        "feedback_sheets_collected": log.feedback_sheets_collected,
        "supervisor_present": log.supervisor_present,
        "technical_issue": log.technical_issue,
        "issue_description": log.issue_description,
        "time_lost_minutes": log.time_lost_minutes,
        "issue_resolved": log.issue_resolved,
        "called_superadmin": log.called_superadmin,
        "student_feedback_1": log.student_feedback_1,
        "student_feedback_2": log.student_feedback_2,
        "student_feedback_3": log.student_feedback_3,
        "created_by": log.created_by,
        "created_at": log.created_at.isoformat() if log.created_at else None,
    }


def _date_value(value):
    try:
        return datetime.strptime(value, "%Y-%m-%d").date()
    except (TypeError, ValueError):
        return None


def _scoped_log(log_id):
    log = db.session.get(SessionLog, log_id)
    if log is None or (current_user.role == "staff" and log.school != current_user.school):
        return None
    return log


def _apply_fields(log, data, creating):
    if not isinstance(data, dict):
        return "Send a JSON object."
    if creating:
        date_value = _date_value(data.get("date"))
        if date_value is None:
            return "Provide date in YYYY-MM-DD format."
        log.date = date_value
        for field in ("start_time", "end_time", "headcount", "engagement"):
            if field not in data:
                return f"{field} is required."

    for field in WRITABLE_FIELDS:
        if field not in data:
            continue
        value = data[field]
        if field in BOOL_FIELDS and not isinstance(value, bool):
            return f"{field} must be true or false."
        if field == "headcount":
            try:
                value = int(value)
            except (TypeError, ValueError):
                return "headcount must be an integer."
            if value < 0:
                return "headcount cannot be negative."
        if field == "engagement":
            try:
                value = int(value)
            except (TypeError, ValueError):
                return "engagement must be an integer from 0 to 100."
            if not 0 <= value <= 100:
                return "engagement must be an integer from 0 to 100."
        if field == "time_lost_minutes" and value is not None:
            try:
                value = int(value)
            except (TypeError, ValueError):
                return "time_lost_minutes must be an integer."
            if value < 0:
                return "time_lost_minutes cannot be negative."
        setattr(log, field, value)

    for field in ("start_time", "end_time"):
        if field in data:
            value = str(data[field]).strip()
            if not value:
                return f"{field} cannot be empty."
            setattr(log, field, value)
    return None


@sessions_bp.get("")
@token_roles("staff", "researcher", "superadmin")
def list_sessions():
    query = SessionLog.query
    if current_user.role == "staff":
        query = query.filter_by(school=current_user.school)
    else:
        school = request.args.get("school")
        if school:
            if school not in Config.SCHOOLS:
                return api_error("Choose a valid school.")
            query = query.filter_by(school=school)
    if request.args.get("date_from"):
        start = _date_value(request.args["date_from"])
        if start is None:
            return api_error("date_from must use YYYY-MM-DD format.")
        query = query.filter(SessionLog.date >= start)
    if request.args.get("date_to"):
        end = _date_value(request.args["date_to"])
        if end is None:
            return api_error("date_to must use YYYY-MM-DD format.")
        query = query.filter(SessionLog.date <= end)
    logs = query.order_by(SessionLog.date.desc(), SessionLog.id.desc()).all()
    return jsonify({"items": [session_payload(log) for log in logs], "count": len(logs)})


@sessions_bp.post("")
@token_roles("staff", "superadmin")
def create_session():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return api_error("Send a JSON object.")
    school = current_user.school if current_user.role == "staff" else str((data or {}).get("school", "")).strip()
    if school not in Config.SCHOOLS:
        return api_error("Choose a valid school.")
    log = SessionLog(school=school, created_by=current_user.id)
    error = _apply_fields(log, data, creating=True)
    if error:
        return api_error(error)
    db.session.add(log)
    db.session.commit()
    return jsonify({"item": session_payload(log)}), 201


@sessions_bp.get("/<int:log_id>")
@token_roles("staff", "researcher", "superadmin")
def get_session(log_id):
    log = _scoped_log(log_id)
    return api_error("Session log not found.", 404) if log is None else jsonify({"item": session_payload(log)})


@sessions_bp.patch("/<int:log_id>")
@token_roles("staff", "superadmin")
def update_session(log_id):
    log = _scoped_log(log_id)
    if log is None:
        return api_error("Session log not found.", 404)
    data = request.get_json(silent=True)
    if isinstance(data, dict) and "school" in data:
        school = data["school"]
        if current_user.role != "superadmin" or school not in Config.SCHOOLS:
            return api_error("Choose a valid school.")
        log.school = school
    if isinstance(data, dict) and "date" in data:
        value = _date_value(data["date"])
        if value is None:
            return api_error("Provide date in YYYY-MM-DD format.")
        log.date = value
    error = _apply_fields(log, data, creating=False)
    if error:
        return api_error(error)
    db.session.commit()
    return jsonify({"item": session_payload(log)})


@sessions_bp.delete("/<int:log_id>")
@token_roles("staff", "superadmin")
def delete_session(log_id):
    log = _scoped_log(log_id)
    if log is None:
        return api_error("Session log not found.", 404)
    db.session.delete(log)
    db.session.commit()
    return "", 204
