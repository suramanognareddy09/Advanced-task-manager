
from datetime import datetime, timezone, date
from flask import Blueprint, jsonify, request
from flask_login import login_required, current_user

from app.extensions import db
from app.models import Task, Activity

tasks_bp = Blueprint("tasks", __name__, url_prefix="/api/tasks")


def record_activity(task, action, details=""):
    activity = Activity(
        user_id=current_user.id,
        task_id=task.id,
        task_title=task.title,
        action=action,
        details=details
    )
    db.session.add(activity)


def task_json(task):
    return {
        "id": task.id,
        "title": task.title,
        "description": task.description,
        "category": task.category,
        "priority": task.priority,
        "due_date": task.due_date.isoformat() if task.due_date else "",
        "completed": task.completed,
        "created_at": task.created_at.isoformat(),
        "updated_at": task.updated_at.isoformat() if task.updated_at else None,
        "completed_at": task.completed_at.isoformat() if task.completed_at else None
    }


def get_owned_task(task_id):
    return db.session.execute(
        db.select(Task).where(
            Task.id == task_id,
            Task.user_id == current_user.id
        )
    ).scalar_one_or_none()


def validate_task(data):
    if not isinstance(data, dict):
        return None, "Invalid request data."

    title = data.get("title", "")
    description = data.get("description", "")
    category = data.get("category", "General")
    priority = data.get("priority", "medium")
    due_date = data.get("due_date", "")

    if not all(isinstance(v, str) for v in
               [title, description, category, priority, due_date]):
        return None, "Invalid field types."

    title = title.strip()
    description = description.strip()
    category = category.strip() or "General"

    if not title or len(title) > 100:
        return None, "Title is required and must be under 100 characters."

    if len(description) > 1000:
        return None, "Description must be under 1000 characters."

    if len(category) > 50:
        return None, "Category must be under 50 characters."

    if priority not in ["high", "medium", "low"]:
        return None, "Invalid priority."

    parsed_date = None

    if due_date:
        try:
            parsed_date = date.fromisoformat(due_date)
        except ValueError:
            return None, "Invalid due date."

    return {
        "title": title,
        "description": description,
        "category": category,
        "priority": priority,
        "due_date": parsed_date
    }, None


@tasks_bp.route("", methods=["GET", "POST"])
@login_required
def tasks_collection():
    if request.method == "GET":
        tasks = db.session.execute(
            db.select(Task)
            .where(Task.user_id == current_user.id)
            .order_by(Task.created_at.desc())
        ).scalars().all()

        return jsonify([task_json(task) for task in tasks])

    values, error = validate_task(request.get_json(silent=True))

    if error:
        return jsonify({"error": error}), 400

    task = Task(user_id=current_user.id, **values)
    db.session.add(task)
    db.session.flush()

    record_activity(task, "created", "Task created.")
    db.session.commit()

    return jsonify(task_json(task)), 201


@tasks_bp.route("/<int:task_id>", methods=["PUT", "DELETE"])
@login_required
def task_detail(task_id):
    task = get_owned_task(task_id)

    if not task:
        return jsonify({"error": "Task not found."}), 404

    if request.method == "PUT":
        values, error = validate_task(request.get_json(silent=True))

        if error:
            return jsonify({"error": error}), 400

        task.title = values["title"]
        task.description = values["description"]
        task.category = values["category"]
        task.priority = values["priority"]
        task.due_date = values["due_date"]

        record_activity(task, "updated", "Task details updated.")
        db.session.commit()

        return jsonify(task_json(task))

    record_activity(task, "deleted", "Task deleted.")
    db.session.delete(task)
    db.session.commit()

    return jsonify({"message": "Task deleted successfully."})


@tasks_bp.patch("/<int:task_id>/complete")
@login_required
def toggle_complete(task_id):
    task = get_owned_task(task_id)

    if not task:
        return jsonify({"error": "Task not found."}), 404

    task.completed = not task.completed

    if task.completed:
        task.completed_at = datetime.now(timezone.utc)
        action = "completed"
        details = "Task marked as completed."
    else:
        task.completed_at = None
        action = "reopened"
        details = "Task reopened."

    record_activity(task, action, details)
    db.session.commit()

    return jsonify(task_json(task))
