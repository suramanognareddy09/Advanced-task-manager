
import os
from datetime import timedelta

from flask import (
    Flask, Blueprint, render_template,
    redirect, url_for, flash, request
)
from flask_login import current_user, login_required
from dotenv import load_dotenv

from app.extensions import db, login_manager, csrf
from app.models import User

load_dotenv()


def create_app():
    app = Flask(__name__, instance_relative_config=True)
    os.makedirs(app.instance_path, exist_ok=True)

    # Secret key
    secret = os.getenv("SECRET_KEY")
    if not secret:
        raise RuntimeError("SECRET_KEY is missing from environment variables.")

    # Database configuration
    database_url = os.getenv(
        "DATABASE_URL",
        "sqlite:///taskflow.db"
    )

    # Convert Render PostgreSQL URLs to psycopg driver format
    if database_url.startswith("postgres://"):
        database_url = database_url.replace(
            "postgres://",
            "postgresql+psycopg://",
            1
        )

    elif database_url.startswith("postgresql://"):
        database_url = database_url.replace(
            "postgresql://",
            "postgresql+psycopg://",
            1
        )

    # Application configuration
    app.config.update(
        SECRET_KEY=secret,

        SQLALCHEMY_DATABASE_URI=database_url,
        SQLALCHEMY_TRACK_MODIFICATIONS=False,

        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",
        SESSION_COOKIE_SECURE=(
            os.getenv("COOKIE_SECURE", "false").lower() == "true"
        ),

        PERMANENT_SESSION_LIFETIME=timedelta(hours=8),

        MAX_CONTENT_LENGTH=2 * 1024 * 1024
    )

    # Initialize extensions
    db.init_app(app)
    login_manager.init_app(app)
    csrf.init_app(app)

    login_manager.login_view = "auth.login"

    # Load logged-in user
    @login_manager.user_loader
    def load_user(user_id):
        try:
            return db.session.get(User, int(user_id))
        except (ValueError, TypeError):
            return None

    # Handle unauthorized requests
    @login_manager.unauthorized_handler
    def unauthorized():
        if request.path.startswith("/api/"):
            return {"error": "Please log in to continue."}, 401

        return redirect(url_for("auth.login"))

    # Import blueprints
    from app.auth import auth
    from app.tasks import tasks_bp
    from app.history import history_bp

    main = Blueprint("main", __name__)

    # Dashboard
    @main.route("/")
    @login_required
    def dashboard():
        return render_template("index.html")

    # Profile and password change
    @main.route("/profile", methods=["GET", "POST"])
    @login_required
    def profile():

        if request.method == "POST":

            current_password = request.form.get(
                "current_password", ""
            )

            new_password = request.form.get(
                "new_password", ""
            )

            confirm = request.form.get(
                "confirm_password", ""
            )

            valid_password = (
                10 <= len(new_password) <= 128
                and any(c.isalpha() for c in new_password)
                and any(c.isdigit() for c in new_password)
            )

            if not current_user.check_password(current_password):
                flash("Current password is incorrect.", "error")

            elif not valid_password:
                flash(
                    "Password must contain 10-128 characters, "
                    "including letters and numbers.",
                    "error"
                )

            elif new_password != confirm:
                flash("Passwords do not match.", "error")

            elif current_user.check_password(new_password):
                flash("Choose a different password.", "error")

            else:
                current_user.set_password(new_password)
                db.session.commit()

                flash(
                    "Password changed successfully.",
                    "success"
                )

                return redirect(url_for("main.profile"))

        return render_template("profile.html")

    # Health check
    @app.route("/health")
    def health():
        return {
            "status": "success",
            "message": "Advanced Task Manager is running"
        }

    # Register blueprints
    app.register_blueprint(auth)
    app.register_blueprint(main)
    app.register_blueprint(tasks_bp)
    app.register_blueprint(history_bp)

    # Create database tables if they do not exist
    with app.app_context():
        db.create_all()

    return app
