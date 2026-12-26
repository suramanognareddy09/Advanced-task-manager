
from datetime import datetime, timezone
from flask_login import UserMixin
from werkzeug.security import generate_password_hash, check_password_hash

from app.extensions import db


def utc_now():
    return datetime.now(timezone.utc)


class User(UserMixin, db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(40), unique=True, nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    created_at = db.Column(db.DateTime(timezone=True),
                            default=utc_now, nullable=False)

    tasks = db.relationship(
        "Task", backref="owner", lazy=True,
        cascade="all, delete-orphan"
    )

    activities = db.relationship(
        "Activity", backref="user", lazy=True,
        cascade="all, delete-orphan"
    )

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)


class Task(db.Model):
    __tablename__ = "tasks"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer,
                        db.ForeignKey("users.id"), nullable=False)

    title = db.Column(db.String(100), nullable=False)
    description = db.Column(db.String(1000), default="")
    category = db.Column(db.String(50), default="General")
    priority = db.Column(db.String(10), default="medium")
    due_date = db.Column(db.Date, nullable=True)

    completed = db.Column(db.Boolean, default=False, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True),
                           default=utc_now, nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True),
                           default=utc_now, onupdate=utc_now)
    completed_at = db.Column(db.DateTime(timezone=True), nullable=True)


class Activity(db.Model):
    __tablename__ = "activities"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer,
                        db.ForeignKey("users.id"), nullable=False)

    # Keep a snapshot even if the original task is deleted.
    task_id = db.Column(db.Integer, nullable=True)
    task_title = db.Column(db.String(100), nullable=False)

    action = db.Column(db.String(30), nullable=False)
    details = db.Column(db.String(500), default="")
    created_at = db.Column(db.DateTime(timezone=True),
                           default=utc_now, nullable=False)
