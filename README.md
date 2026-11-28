# EduTracker

EduTracker helps the IISc–Ekstep Foundation case study team plan school sessions and keep records of session attendance, engagement, feedback, and technical issues. The existing Flask/Jinja application remains available while a Vue frontend and JSON API are introduced in stages.

## Current stack

- Backend: Flask, Flask-SQLAlchemy, Flask-Migrate, and Flask-Login
- Frontend foundation: Vue 3, Vite, and Axios
- Database: SQLite by default; PostgreSQL can be selected with `DATABASE_URL`

The project is being adapted to the placement activity requirements. Token authentication and the full REST CRUD API are planned for a later run; the current API endpoint is a health check.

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

   Set `SECRET_KEY` in `.env` to a long random value. Set `BOOTSTRAP_ADMIN_PASSWORD` to create the initial administrator on first startup. To populate the demo dataset with `python seed.py`, also set `DEMO_STAFF_PASSWORD`. Leave `DATABASE_URL` as-is for a local SQLite database, or provide a PostgreSQL connection URL.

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

## API (current)

### `GET /api/health`

Returns a basic service status for frontend connectivity checks.

```json
{
  "status": "ok",
  "service": "edutracker-api"
}
```

Authentication, role-protected resources, and CRUD endpoints will be documented here as they are implemented.

## Project structure

```text
api/                 Flask JSON API blueprint
frontend/            Vue 3 + Vite application
models.py            SQLAlchemy models
app.py                Flask app factory and existing web routes
templates/            Existing Jinja pages
static/                Existing static assets
```
