
# ✦ TaskFlow 2.0 – Advanced Task Management System

A professional multi-user task management web application.

## Features

- Secure user registration and login
- Individual user workspaces
- Password hashing
- User-specific task management
- Create, read, update and delete tasks
- Completion and reopening tracking
- Permanent activity history
- Task creation and completion timestamps
- Categories and priorities
- Due date tracking
- Search and filters
- Personal dashboard statistics
- Dark and light themes
- Responsive user interface
- SQLite database persistence
- CSRF protection

## Technologies

- Python
- Flask
- Flask-SQLAlchemy
- Flask-Login
- Flask-WTF
- SQLite
- HTML5
- CSS3
- JavaScript
- Git and GitHub

## Installation

Create a virtual environment:

    python -m venv venv

Activate on Windows:

    venv\Scripts\activate

Install dependencies:

    pip install -r requirements.txt

Configure the .env file with SECRET_KEY.

Run:

    python run.py

Open:

    http://127.0.0.1:5000

## Database

SQLite stores users, tasks and activities.

Each task and activity is linked to its owner.

## API

| Method | Endpoint | Function |
|---|---|---|
| GET | /api/tasks | View personal tasks |
| POST | /api/tasks | Create task |
| PUT | /api/tasks/{id} | Update task |
| DELETE | /api/tasks/{id} | Delete task |
| PATCH | /api/tasks/{id}/complete | Toggle completion |
| GET | /history | View activity history |
| GET | /profile | View account |

## Security

- Password hashing
- Session authentication
- CSRF protection
- User-specific database queries
- Input validation

## Deployment

Deploy using a Python-compatible hosting service.
Use PostgreSQL for production and configure secure cookies.