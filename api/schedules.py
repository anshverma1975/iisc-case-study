"""Role-scoped CRUD endpoints for session schedule proposals."""

from datetime import datetime

from flask import Blueprint, jsonify, request
from flask_security import current_user

from api.common import api_error, token_roles, valid_time, valid_time_range
from config import Config
from models import Schedule, db


schedules_bp = Blueprint("api_schedules", __name__)
SCHEDULE_STATUSES = {"pending", "accepted", "rejected", "cancelled"}


def schedule_payload(item):
    return {
        "id": item.id,
        "school": item.school,
        "proposed_date": item.proposed_date.isoformat(),
        "start_time": item.start_time,
        "end_time": item.end_time,
        "session_type": item.session_type,
        "topic": item.topic,
        "proposed_by": item.proposed_by,
        "status": item.status,
        "resolved_by": item.resolved_by,
        "created_at": item.created_at.isoformat() if item.created_at else None,
    }


def _date_value(value):
    try:
        return datetime.strptime(value, "%Y-%m-%d").date()
    except (TypeError, ValueError):
        return None


def _scoped_schedule(schedule_id):
    item = db.session.get(Schedule, schedule_id)
    if item is None or (current_user.role == "staff" and item.school != current_user.school):
        return None
    return item


@schedules_bp.get("")
@token_roles("staff", "researcher", "superadmin")
def list_schedules():
    query = Schedule.query
    if current_user.role == "staff":
        query = query.filter_by(school=current_user.school)
    else:
        school = request.args.get("school")
        if school:
            if school not in Config.SCHOOLS:
                return api_error("Choose a valid school.")
            query = query.filter_by(school=school)
    status = request.args.get("status")
    if status:
        if status not in SCHEDULE_STATUSES:
            return api_error("Choose a valid schedule status.")
        query = query.filter_by(status=status)
    items = query.order_by(Schedule.proposed_date.asc(), Schedule.start_time.asc()).all()
    return jsonify({"items": [schedule_payload(item) for item in items], "count": len(items)})


@schedules_bp.post("")
@token_roles("staff", "superadmin")
def create_schedule():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return api_error("Send a JSON object.")
    school = current_user.school if current_user.role == "staff" else str(data.get("school", "")).strip()
    proposed_date = _date_value(data.get("proposed_date"))
    start_time = str(data.get("start_time", "")).strip()
    end_time = str(data.get("end_time", "")).strip()
    if school not in Config.SCHOOLS:
        return api_error("Choose a valid school.")
    if proposed_date is None or not start_time or not end_time:
        return api_error("proposed_date, start_time, and end_time are required; use YYYY-MM-DD for the date.")
    if not valid_time_range(start_time, end_time):
        return api_error("Start and end times must be valid 24-hour times, with the end after the start.")
    session_type = data.get("session_type", "normal")
    if not isinstance(session_type, str) or session_type not in {"normal", "experiment"}:
        return api_error("session_type must be normal or experiment.")
    topic = data.get("topic", "")
    if topic is not None and not isinstance(topic, str):
        return api_error("topic must be text.")
    if isinstance(topic, str) and len(topic) > 200:
        return api_error("topic must be at most 200 characters.")
    item = Schedule(
        school=school,
        proposed_date=proposed_date,
        start_time=start_time,
        end_time=end_time,
        session_type=session_type,
        topic=topic.strip() or None if isinstance(topic, str) else None,
        proposed_by=current_user.id,
        status="pending",
    )
    db.session.add(item)
    db.session.commit()
    return jsonify({"item": schedule_payload(item)}), 201


@schedules_bp.get("/<int:schedule_id>")
@token_roles("staff", "researcher", "superadmin")
def get_schedule(schedule_id):
    item = _scoped_schedule(schedule_id)
    return api_error("Schedule proposal not found.", 404) if item is None else jsonify({"item": schedule_payload(item)})


@schedules_bp.patch("/<int:schedule_id>")
@token_roles("staff", "superadmin")
def update_schedule(schedule_id):
    item = _scoped_schedule(schedule_id)
    if item is None:
        return api_error("Schedule proposal not found.", 404)
    if current_user.role == "staff" and (item.proposed_by != current_user.id or item.status != "pending"):
        return api_error("Staff may edit only their own pending proposals.", 403)
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return api_error("Send a JSON object.")

    if "school" in data:
        if current_user.role != "superadmin" or data["school"] not in Config.SCHOOLS:
            return api_error("Choose a valid school.")
        item.school = data["school"]
    if "proposed_date" in data:
        parsed_date = _date_value(data["proposed_date"])
        if parsed_date is None:
            return api_error("proposed_date must use YYYY-MM-DD format.")
        item.proposed_date = parsed_date
    for field in ("start_time", "end_time"):
        if field in data:
            value = data[field]
            if not valid_time(value):
                return api_error(f"{field} must use 24-hour HH:MM format.")
            setattr(item, field, value)
    if ("start_time" in data or "end_time" in data) and not valid_time_range(item.start_time, item.end_time):
        return api_error("Start and end times must be valid 24-hour times, with the end after the start.")
    if "session_type" in data:
        if not isinstance(data["session_type"], str) or data["session_type"] not in {"normal", "experiment"}:
            return api_error("session_type must be normal or experiment.")
        item.session_type = data["session_type"]
    if "topic" in data:
        if data["topic"] is not None and not isinstance(data["topic"], str):
            return api_error("topic must be text.")
        if isinstance(data["topic"], str) and len(data["topic"]) > 200:
            return api_error("topic must be at most 200 characters.")
        item.topic = data["topic"].strip() or None if isinstance(data["topic"], str) else None
    if "status" in data:
        status = data["status"]
        if current_user.role != "superadmin" or not isinstance(status, str) or status not in SCHEDULE_STATUSES:
            return api_error("Only a superadmin can set a valid schedule status.", 403)
        item.status = status
        item.resolved_by = current_user.id if item.status in {"accepted", "rejected", "cancelled"} else None

    db.session.commit()
    return jsonify({"item": schedule_payload(item)})


@schedules_bp.delete("/<int:schedule_id>")
@token_roles("staff", "superadmin")
def delete_schedule(schedule_id):
    item = _scoped_schedule(schedule_id)
    if item is None:
        return api_error("Schedule proposal not found.", 404)
    if current_user.role == "staff" and (item.proposed_by != current_user.id or item.status != "pending"):
        return api_error("Staff may delete only their own pending proposals.", 403)
    db.session.delete(item)
    db.session.commit()
    return "", 204
