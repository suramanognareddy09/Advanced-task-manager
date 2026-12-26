
from flask import Blueprint, render_template
from flask_login import login_required, current_user

from app.extensions import db
from app.models import Activity

history_bp = Blueprint("history", __name__)


@history_bp.route("/history")
@login_required
def history():
    activities = db.session.execute(
        db.select(Activity)
        .where(Activity.user_id == current_user.id)
        .order_by(Activity.created_at.desc())
        .limit(500)
    ).scalars().all()

    return render_template(
        "history.html",
        activities=activities
    )
