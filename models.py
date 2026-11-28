from flask_sqlalchemy import SQLAlchemy
from flask_security import RoleMixin, UserMixin as SecurityUserMixin, hash_password
from werkzeug.security import check_password_hash
from uuid import uuid4

db = SQLAlchemy()

roles_users = db.Table(
    "roles_users",
    db.Column("user_id", db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
    db.Column("role_id", db.Integer, db.ForeignKey("roles.id", ondelete="CASCADE"), primary_key=True),
)


class Role(db.Model, RoleMixin):
    __tablename__ = "roles"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(80), unique=True, nullable=False)
    description = db.Column(db.String(255))


class User(db.Model, SecurityUserMixin):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(120), unique=True, nullable=False)
    username = db.Column(db.String(80), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    name = db.Column(db.String(120), nullable=False)
    role = db.Column(db.String(20), nullable=False)
    school = db.Column(db.String(50), nullable=True)
    active = db.Column(db.Boolean, nullable=False, default=True, server_default=db.true())
    fs_uniquifier = db.Column(db.String(64), unique=True, nullable=False, default=lambda: uuid4().hex)
    roles = db.relationship("Role", secondary=roles_users, backref=db.backref("users", lazy="dynamic"))

    @property
    def password(self):
        """Flask-Security password attribute mapped to the existing DB column."""
        return self.password_hash

    @password.setter
    def password(self, value):
        self.password_hash = value

    def set_password(self, password):
        self.password_hash = hash_password(password)

    def check_password(self, password):
        if self.password_hash.startswith(("scrypt:", "pbkdf2:")):
            if not check_password_hash(self.password_hash, password):
                return False
            self.set_password(password)
            return True
        from flask import current_app

        security = current_app.extensions.get("security")
        return bool(security and security.datastore.verify_and_update_password(password, self))

    def __repr__(self):
        return f"<User {self.username} ({self.role})>"


from datetime import datetime as _datetime


class SessionLog(db.Model):
    __tablename__ = "session_logs"

    id = db.Column(db.Integer, primary_key=True)
    school = db.Column(db.String(50), nullable=False)
    date = db.Column(db.Date, nullable=False)
    start_time = db.Column(db.String(10))
    end_time = db.Column(db.String(10))
    headcount = db.Column(db.Integer, nullable=False)
    engagement = db.Column(db.Integer, nullable=False)
    session_type = db.Column(db.String(20), default="normal")
    notes = db.Column(db.Text)

    feedback_sheets_collected = db.Column(db.Boolean, default=False)
    supervisor_present = db.Column(db.Boolean, default=False)

    technical_issue = db.Column(db.Boolean, default=False)
    issue_description = db.Column(db.Text, nullable=True)
    time_lost_minutes = db.Column(db.Integer, nullable=True)
    issue_resolved = db.Column(db.Boolean, default=False)
    called_superadmin = db.Column(db.Boolean, default=False)
    session_start_photo_data = db.Column(db.Text, nullable=True)   # base64 image

    student_feedback_1 = db.Column(db.Text)
    student_feedback_2 = db.Column(db.Text)
    student_feedback_3 = db.Column(db.Text)

    created_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    created_at = db.Column(db.DateTime, default=_datetime.utcnow)

    staff = db.relationship("User", backref="session_logs")
    photos = db.relationship("SessionPhoto", backref="session_log", lazy=True)


class SessionPhoto(db.Model):
    __tablename__ = "session_photos"

    id = db.Column(db.Integer, primary_key=True)
    session_log_id = db.Column(db.Integer, db.ForeignKey("session_logs.id"), nullable=False)
    photo_type = db.Column(db.String(30), nullable=False)
    file_path = db.Column(db.String(255), nullable=False)
    uploaded_at = db.Column(db.DateTime, default=_datetime.utcnow)


class Schedule(db.Model):
    __tablename__ = "schedules"

    id = db.Column(db.Integer, primary_key=True)
    school = db.Column(db.String(50), nullable=False)
    proposed_date = db.Column(db.Date, nullable=False)
    start_time = db.Column(db.String(10))
    end_time = db.Column(db.String(10))
    session_type = db.Column(db.String(20), default="normal")
    topic = db.Column(db.String(200), nullable=True)
    proposed_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    # status: 'pending' | 'accepted' | 'rejected' | 'cancelled'
    status = db.Column(db.String(20), default="pending")
    resolved_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)

    created_at = db.Column(db.DateTime, default=_datetime.utcnow)

    proposer = db.relationship("User", foreign_keys=[proposed_by], backref="proposed_schedules")
    resolver = db.relationship("User", foreign_keys=[resolved_by])
