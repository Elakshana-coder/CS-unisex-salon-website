"""
CS Unisex Salon & Tattoos Studio - Flask application.

This file:
  1. Starts the Flask web server.
  2. Creates salon.db (with the appointments table) automatically on startup.
  3. Renders the website from templates/index.html.
  4. Accepts appointment REQUESTS at POST /api/appointments, validates them,
     and stores them in SQLite.
"""

import os
import re
import sqlite3
from datetime import date, datetime

from flask import Flask, jsonify, render_template, request

# Base folder = the folder that contains app.py
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATABASE = os.path.join(BASE_DIR, "salon.db")

# The exact services shown on the website. Keeping this list here means the
# HTML dropdown and the server validation always stay in sync.
SERVICES = [
    "Haircuts and Styling",
    "Hair Spa and Treatments",
    "Hair Colouring",
    "Bridal and Party Makeup",
    "Facial and Skincare",
    "Manicure and Pedicure",
    "Men's Grooming",
    "Tattoo Designing and Custom Tattoo Art",
]

# Simple validation patterns for phone numbers and email addresses
PHONE_PATTERN = re.compile(r"^[+\d][\d\s()\-]{7,19}$")
EMAIL_PATTERN = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")

app = Flask(__name__)


def get_db_connection():
    """Open a connection to the SQLite database file."""
    connection = sqlite3.connect(DATABASE)
    connection.row_factory = sqlite3.Row
    return connection


def init_db():
    """Create salon.db and the appointments table if they do not exist yet."""
    with get_db_connection() as connection:
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS appointments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                customer_name TEXT NOT NULL,
                phone TEXT NOT NULL,
                email TEXT NOT NULL,
                service TEXT NOT NULL,
                preferred_date TEXT NOT NULL,
                preferred_time TEXT NOT NULL,
                message TEXT NOT NULL DEFAULT '',
                status TEXT NOT NULL DEFAULT 'requested',
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            )
            """
        )
        connection.commit()


# Runs as soon as the application starts, so the database is always ready.
init_db()


@app.route("/")
def index():
    """Display the single-page website."""
    return render_template("index.html", services=SERVICES)


@app.route("/api/appointments", methods=["POST"])
def create_appointment():
    """
    Receive an appointment request from the booking form.

    Returns JSON with:
      - success: True / False
      - message: a human-readable status message
      - errors:  per-field error messages (only when success is False)
    """
    # Accept JSON (sent by the Fetch API) or normal form data as a fallback.
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        data = request.form.to_dict()

    def clean(field):
        value = data.get(field, "")
        return value.strip() if isinstance(value, str) else ""

    customer_name = clean("customer_name")
    phone = clean("phone")
    email = clean("email")
    service = clean("service")
    preferred_date = clean("preferred_date")
    preferred_time = clean("preferred_time")
    message = clean("message")

    errors = {}

    # 1. Required fields and basic length checks
    if not customer_name:
        errors["customer_name"] = "Please enter your name."
    elif len(customer_name) < 2 or len(customer_name) > 100:
        errors["customer_name"] = "Please enter a name between 2 and 100 characters."

    if not phone:
        errors["phone"] = "Please enter your phone number."
    elif not PHONE_PATTERN.match(phone) or not (8 <= sum(c.isdigit() for c in phone) <= 15):
        errors["phone"] = "Please enter a valid phone number (8-15 digits)."

    if not email:
        errors["email"] = "Please enter your email address."
    elif len(email) > 254 or not EMAIL_PATTERN.match(email):
        errors["email"] = "Please enter a valid email address."

    if not service:
        errors["service"] = "Please select a service."
    elif service not in SERVICES:
        errors["service"] = "Please choose one of the listed services."

    # 2. Date must be today or in the future (no past dates)
    if not preferred_date:
        errors["preferred_date"] = "Please choose a preferred date."
    else:
        try:
            chosen_date = datetime.strptime(preferred_date, "%Y-%m-%d").date()
            if chosen_date < date.today():
                errors["preferred_date"] = "Past dates cannot be selected."
            elif chosen_date > date.today().replace(year=date.today().year + 1):
                errors["preferred_date"] = "Please choose a date within the next year."
        except ValueError:
            errors["preferred_date"] = "Please enter a valid date (YYYY-MM-DD)."

    # 3. Time must be a valid 24-hour HH:MM value
    if not preferred_time:
        errors["preferred_time"] = "Please choose a preferred time."
    else:
        try:
            datetime.strptime(preferred_time, "%H:%M")
        except ValueError:
            errors["preferred_time"] = "Please enter a valid time (HH:MM)."

    if len(message) > 1000:
        errors["message"] = "Please keep your message under 1000 characters."

    if errors:
        return (
            jsonify(
                {
                    "success": False,
                    "message": "Please fix the highlighted fields and try again.",
                    "errors": errors,
                }
            ),
            400,
        )

    # 4. Save the request in SQLite. The status is "requested" because the
    #    salon still needs to confirm availability with the customer.
    with get_db_connection() as connection:
        connection.execute(
            """
            INSERT INTO appointments
                (customer_name, phone, email, service, preferred_date, preferred_time, message)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (customer_name, phone, email, service, preferred_date, preferred_time, message),
        )
        connection.commit()

    return (
        jsonify(
            {
                "success": True,
                "message": (
                    "Thank you! Your appointment request has been received. "
                    "Our team will contact you shortly to confirm availability."
                ),
            }
        ),
        201,
    )


if __name__ == "__main__":
    # Local development server: http://127.0.0.1:5000
    app.run(debug=True)
