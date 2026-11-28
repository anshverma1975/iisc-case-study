# EduTracker

EduTracker is a session-planning and record-keeping application for the IISc–EkStep Foundation case study. School staff can propose sessions and record attendance, engagement, feedback, and technical issues. Researchers can review records across schools, and superadmins can manage accounts and resolve schedule proposals.

The project includes a Vue 3 frontend, a Flask REST API, and the existing Flask/Jinja web interface.

## Features

- Register staff and researcher accounts; bootstrap a superadmin from environment settings.
- Sign in with a username or email and receive a time-limited API access token.
- Create, read, update, and delete session logs and schedule proposals, subject to role and school permissions.
- Let superadmins create and manage staff and researcher accounts.
- Filter sessions by school and date, and schedules by school and status.
- Export session data to CSV from the server-rendered interface.
- Store data in SQLite by default, with PostgreSQL supported through `DATABASE_URL`.

## Tech stack

- **Backend:** Python, Flask, Flask-SQLAlchemy, Flask-Migrate, Flask-Login, Flask-Security-Too
- **Frontend:** Vue 3, Vite, Axios
- **Database:** SQLite by default; PostgreSQL optional
- **Background jobs:** Celery and Redis are not currently implemented. CSV exports run synchronously.

## Requirements

- Python 3.10 or newer
- Node.js 20.19 or newer
- npm

## Local setup (Windows PowerShell)

Run these commands from the project root:

```powershell
Set-Location "E:\my projects\IIC\iisc-case-study-main"
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `.env` and set unique random values for `SECRET_KEY` and `SECURITY_PASSWORD_SALT`. For a local demo, configure the following account settings:

```dotenv
BOOTSTRAP_ADMIN_USERNAME=admin
BOOTSTRAP_ADMIN_EMAIL=admin@example.com
BOOTSTRAP_ADMIN_NAME=Demo Administrator
BOOTSTRAP_ADMIN_PASSWORD=DemoAdmin123!
DEMO_STAFF_PASSWORD=DemoStaff123!
```

These example passwords are for a local demo database only. Do not use them on a public or production deployment. Keep `.env` private; it is ignored by Git.

### Create the demo data

After configuring `.env`, run:

```powershell
python seed.py
```

This creates the superadmin if one does not already exist, creates staff accounts for Schools A, B, and C, and adds example sessions and schedules. Seeding is safe to rerun for existing demo data; it does not reset passwords on accounts that already exist. On an existing database, use the password that was set when each account was first created.

### Sample demo accounts

These accounts are created by `python seed.py` on a new local database with the example `.env` values above:

| Role | Username | Email | Password |
| --- | --- | --- | --- |
| Superadmin | `admin` | `admin@example.com` | `DemoAdmin123!` |
| Staff, School A | `staff_A` | `staffA@school.edu` | `DemoStaff123!` |
| Staff, School B | `staff_B` | `staffB@school.edu` | `DemoStaff123!` |
| Staff, School C | `staff_C` | `staffC@school.edu` | `DemoStaff123!` |

Researchers are not seeded. Create a researcher through the Vue registration form or `POST /api/auth/register`. Public registration supports the `staff` and `researcher` roles; superadmin accounts must be bootstrapped through environment settings.

## Run the application

Keep both servers running in separate PowerShell terminals.

**Terminal 1 — Flask backend**, from the project root:

```powershell
Set-Location "E:\my projects\IIC\iisc-case-study-main"
& ".\.venv\Scripts\python.exe" app.py
```

Flask serves the API and server-rendered interface at `http://127.0.0.1:5000`.

**Terminal 2 — Vue frontend:**

```powershell
Set-Location "E:\my projects\IIC\iisc-case-study-main\frontend"
npm install
npm run dev -- --host 127.0.0.1 --port 5173
```

Open the Vue app at `http://127.0.0.1:5173`. Vite proxies requests under `/api` to Flask on port 5000. The API readiness endpoint is `http://127.0.0.1:5000/api/health` and returns:

```json
{"status":"ok","service":"edutracker-api"}
```

If a port is already in use, stop the existing development server before starting another copy. Use `Ctrl+C` in the server terminal to stop it.

## Authentication

### Register

`POST /api/auth/register` creates a staff or researcher account and returns an access token. The password must be at least 10 characters. Staff registration requires a school (`A`, `B`, or `C`); researchers do not have a school.

```http
POST /api/auth/register
Content-Type: application/json

{
  "username": "researcher_1",
  "email": "researcher@example.com",
  "name": "Example Researcher",
  "password": "A-Strong-Password-1!",
  "role": "researcher"
}
```

### Login and use a token

`POST /api/auth/login` accepts a username or email and password. The response includes an eight-hour token. Send it on protected routes using the `Authentication-Token` header:

```http
POST /api/auth/login
Content-Type: application/json

{"username":"staff_A","password":"DemoStaff123!"}
```

```http
Authentication-Token: <access_token>
Accept: application/json
```

The Vue app stores its token in the current tab's session storage and adds the header to API requests. `POST /api/auth/logout` invalidates existing tokens for that account. Deactivating an account or changing its password also invalidates outstanding tokens.

## REST API

All API routes are under `/api`. Protected routes require a valid `Authentication-Token`. JSON errors have the form `{"error":"..."}`. Successful deletes return HTTP `204` with an empty response body.

### Authentication routes

| Method | Endpoint | Access |
| --- | --- | --- |
| `GET` | `/api/health` | Public |
| `POST` | `/api/auth/register` | Public; creates staff or researcher |
| `POST` | `/api/auth/login` | Public |
| `GET` | `/api/auth/me` | Authenticated |
| `POST` | `/api/auth/logout` | Authenticated |

### Session logs

| Method | Endpoint | Access |
| --- | --- | --- |
| `GET` | `/api/sessions` | Staff, researcher, superadmin |
| `POST` | `/api/sessions` | Staff, superadmin |
| `GET` | `/api/sessions/{id}` | Staff, researcher, superadmin |
| `PATCH` | `/api/sessions/{id}` | Staff, superadmin |
| `DELETE` | `/api/sessions/{id}` | Staff, superadmin |

Staff can access and manage session logs for their own school. Researchers have read-only access across schools. Superadmins can manage all schools. List filters: `school`, `date_from`, and `date_to` (dates use `YYYY-MM-DD`). A staff member's school is taken from their account; superadmins must include `school` when creating a session.

Create a session with `date`, `start_time`, `end_time`, `headcount`, and `engagement`. Times use 24-hour `HH:MM`; the end must follow the start. `engagement` must be an integer from 0 to 100. Other accepted fields include `session_type`, `notes`, `feedback_sheets_collected`, `supervisor_present`, `technical_issue`, `issue_description`, `time_lost_minutes`, `issue_resolved`, `called_superadmin`, and three student feedback fields.

```json
{
  "date": "2026-10-12",
  "start_time": "09:00",
  "end_time": "10:00",
  "headcount": 35,
  "engagement": 82,
  "session_type": "normal",
  "notes": "Students participated in the reading activity."
}
```

### Schedule proposals

| Method | Endpoint | Access |
| --- | --- | --- |
| `GET` | `/api/schedules` | Staff, researcher, superadmin |
| `POST` | `/api/schedules` | Staff, superadmin |
| `GET` | `/api/schedules/{id}` | Staff, researcher, superadmin |
| `PATCH` | `/api/schedules/{id}` | Staff, superadmin |
| `DELETE` | `/api/schedules/{id}` | Staff, superadmin |

Staff can view schedules for their school and edit or delete only their own pending proposals. Researchers have read-only access. Superadmins can manage schedules across schools and resolve proposals. List filters: `school` and `status` (`pending`, `accepted`, `rejected`, or `cancelled`).

Create a proposal with `proposed_date`, `start_time`, and `end_time` (date format `YYYY-MM-DD`, time format `HH:MM`). `session_type` (`normal` or `experiment`) and `topic` are optional. Staff school is taken from the signed-in account; superadmins must include `school`. Only superadmins can change proposal `status`.

### User management

All user management routes require a superadmin token.

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/users` | List users |
| `POST` | `/api/users` | Create a staff or researcher |
| `GET` | `/api/users/{id}` | Get a user |
| `PATCH` | `/api/users/{id}` | Update account details, role, active state, or password |
| `DELETE` | `/api/users/{id}` | Delete a user without activity history |

Accounts with session or schedule history cannot be deleted; deactivate them instead. Superadmin accounts cannot be created or promoted through this API.

### Common status codes

- `400` — invalid or incomplete request data
- `401` — missing, invalid, or expired token; or invalid login credentials
- `403` — the account role does not allow the action
- `404` — the requested resource does not exist or is outside the user's school scope
- `409` — duplicate account or conflicting operation

## Configuration and deployment

- `.env.example` lists supported settings. `.env`, database files, and uploaded photos are excluded from Git.
- SQLite is used by default. Set `DATABASE_URL` to a PostgreSQL connection string for PostgreSQL.
- Use unique, randomly generated `SECRET_KEY` and `SECURITY_PASSWORD_SALT` values. Do not publish them.
- Use HTTPS and set `COOKIE_SECURE=true` in an HTTPS deployment. Keep `FLASK_DEBUG=0` outside local development.
- The Vue dev server is for local development. A production frontend build can be created with `cd frontend; npm run build`; hosting the generated `frontend/dist` files is a separate deployment configuration.
- Celery and Redis background jobs are not included in this version.

## Project structure

```text
api/                 Flask JSON API (auth, sessions, schedules, users)
frontend/            Vue 3 + Vite application
models.py            SQLAlchemy models
app.py               Flask app factory and server-rendered routes
seed.py              Local demo accounts and sample data
templates/           Jinja templates
static/              Static assets and uploaded files
```

## Repository

[GitHub: anshverma1975/iisc-case-study](https://github.com/anshverma1975/iisc-case-study)
