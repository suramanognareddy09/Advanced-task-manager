
import re
from flask import Blueprint, render_template, request, redirect, url_for, flash
from flask_login import login_user, logout_user, login_required, current_user
from sqlalchemy import or_

from app.extensions import db
from app.models import User

auth = Blueprint("auth", __name__)


@auth.route("/register", methods=["GET", "POST"])
def register():
    if current_user.is_authenticated:
        return redirect(url_for("main.dashboard"))

    if request.method == "POST":
        username = request.form.get("username", "").strip()
        email = request.form.get("email", "").strip().lower()
        password = request.form.get("password", "")
        confirm = request.form.get("confirm_password", "")

        if not re.fullmatch(r"[A-Za-z0-9_]{3,40}", username):
            flash("Username must be 3-40 characters using letters, numbers or underscores.", "error")
            return render_template("register.html")

        if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email) or len(email) > 120:
            flash("Enter a valid email address.", "error")
            return render_template("register.html")

        if len(password) < 10 or len(password) > 128:
            flash("Password must contain 10-128 characters.", "error")
            return render_template("register.html")

        if not re.search(r"[A-Za-z]", password) or not re.search(r"\d", password):
            flash("Password must contain at least one letter and one number.", "error")
            return render_template("register.html")

        if password != confirm:
            flash("Passwords do not match.", "error")
            return render_template("register.html")

        existing = db.session.execute(
            db.select(User).where(
                or_(User.username == username, User.email == email)
            )
        ).scalar_one_or_none()

        if existing:
            flash("Username or email is already registered.", "error")
            return render_template("register.html")

        user = User(username=username, email=email)
        user.set_password(password)

        db.session.add(user)
        db.session.commit()

        login_user(user)
        flash("Your account was created successfully!", "success")

        return redirect(url_for("main.dashboard"))

    return render_template("register.html")


@auth.route("/login", methods=["GET", "POST"])
def login():
    if current_user.is_authenticated:
        return redirect(url_for("main.dashboard"))

    if request.method == "POST":
        email = request.form.get("email", "").strip().lower()
        password = request.form.get("password", "")

        user = db.session.execute(
            db.select(User).where(User.email == email)
        ).scalar_one_or_none()

        if user and user.check_password(password):
            login_user(user, remember=False)
            flash("Welcome back!", "success")
            return redirect(url_for("main.dashboard"))

        flash("Incorrect email or password.", "error")

    return render_template("login.html")


@auth.route("/logout", methods=["POST"])
@login_required
def logout():
    logout_user()
    flash("You have been logged out.", "success")
    return redirect(url_for("auth.login"))
