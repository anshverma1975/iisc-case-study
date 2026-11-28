# EduTracker

EduTracker helps the IISc–Ekstep Foundation case study team plan school sessions and keep records of session attendance, engagement, feedback, and technical issues. The existing Flask/Jinja application remains available while a Vue frontend and JSON API are introduced in stages.

## Current stack

- Backend: Flask, Flask-SQLAlchemy, Flask-Migrate, Flask-Login, and Flask-Security-Too
- Frontend foundation: Vue 3, Vite, and Axios
- Database: SQLite by default; PostgreSQL can be selected with `DATABASE_URL`

The Vue interface supports sign-in, registration, session log management, schedule proposals, and superadmin account management. It uses the JSON API with Flask-Security tokens. The existing Jinja pages remain available during the transition.

## Prerequisites

- Python 3.10 or newer
- Node.js 20.19 or newer

## Local setup

1. Create and activate a Python virtual environment.

   ```powershell
   py -m venv .venv
   .\.venv\Scripts\Activate.ps1
   ```

2. Install backend dependencies and configure the environment.

   ```powershell
   python -m pip install -r requirements.txt
   Copy-Item .env.example .env
   ```

   Set `SECRET_KEY` and `SECURITY_PASSWORD_SALT` in `.env` to long random values. Set `BOOTSTRAP_ADMIN_PASSWORD` to create the initial administrator on first startup. To populate the demo dataset with `python seed.py`, also set `DEMO_STAFF_PASSWORD`. Leave `DATABASE_URL` as-is for a local SQLite database, or provide a PostgreSQL connection URL.

3. Start Flask from the project root.

   ```powershell
   python app.py
   ```

   The existing server-rendered app is available at `http://127.0.0.1:5000`. The API health endpoint is `http://127.0.0.1:5000/api/health`.

4. In a second terminal, install and start the Vue frontend.

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

   Open the URL printed by Vite (normally `http://localhost:5173`). During development, Vite forwards `/api` requests to Flask on port 5000.

## API

### `GET /api/health`

Returns a basic service status for frontend connectivity checks. API responses use JSON, except successful deletes which return HTTP 204 with an empty body.

```json
{
  "status": "ok",
  "service": "edutracker-api"
}
```

### Authentication

- `POST /api/auth/register` — register a staff or researcher account. Staff registration requires a school. Registration requires `username`, `email`, `name`, and a password of at least 10 characters.
- `POST /api/auth/login` — accept `username` or `email` plus `password`; returns an eight-hour access token.
- `GET /api/auth/me` — return the authenticated account.
- `POST /api/auth/logout` — rotate the account token identifier, invalidating its existing tokens.

Send the token in the `Authentication-Token` request header on protected routes. Flask-Security signs the token and expires it after eight hours. An administrator password reset, account deactivation, or logout invalidates outstanding tokens.
The Vue app keeps the token in the current browser tab's session storage and attaches it to API requests automatically.

```http
Authentication-Token: <access_token>
Accept: application/json
```

### Resource endpoints

| Resource | Endpoints | Access |
| --- | --- | --- |
| Session logs | `GET/POST /api/sessions`, `GET/PATCH/DELETE /api/sessions/{id}` | Staff can manage their school; researchers can read; superadmins can manage all schools. |
| Schedules | `GET/POST /api/schedules`, `GET/PATCH/DELETE /api/schedules/{id}` | Staff can manage their own pending proposals and view their school; researchers can read; superadmins can manage all schools and resolve proposals. |
| Users | `GET/POST /api/users`, `GET/PATCH/DELETE /api/users/{id}` | Superadmin only. Accounts with session or schedule history can be deactivated instead of deleted. |

Session list filters: `school`, `date_from`, `date_to`. Schedule list filters: `school`, `status`. Staff school scope is enforced from the authenticated account, regardless of query or request data.

Create and update routes accept JSON. Dates use `YYYY-MM-DD`. Session log creation requires `date`, `start_time`, `end_time`, `headcount`, and `engagement`; engagement must be from 0 to 100. Schedule creation requires `proposed_date`, `start_time`, and `end_time`; superadmins must also provide `school`.

Example login:

```http
POST /api/auth/login
Content-Type: application/json

{"username":"staff_A","password":"your-password"}
```

API errors return `{"error":"..."}` with an appropriate HTTP status (400 validation, 401 authentication, 403 permission, 404 missing resource, 409 conflict).

## Project structure

```text
api/                 Flask JSON API blueprint
frontend/            Vue 3 + Vite application
models.py            SQLAlchemy models
app.py                Flask app factory and existing web routes
templates/            Existing Jinja pages
static/                Existing static assets
```
