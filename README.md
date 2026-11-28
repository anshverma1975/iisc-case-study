# EduTracker

Made for IISc - Ekstep Foundation's Case study.

## Project overview
EduTracker records classroom sessions and schedules across schools. It has three roles: superadmin, researcher and lab staff.

**Tech stack:** Flask, SQLAlchemy, Flask-Security, Vue 3, Axios. SQLite by default, PostgreSQL through `DATABASE_URL`.

## Features
- Registration, login and role-based access
- Token authentication for the REST API (Flask-Security)
- CRUD for session logs, schedule proposals and users
- Session photo capture, filters, CSV export and school summaries
- Server-rendered web app at `/` and a Vue + Axios client at `/vue`

## Installation
```bash
git clone https://github.com/anshverma1975/iisc-case-study.git
cd iisc-case-study
python -m venv venv
venv\Scripts\activate          # macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
python seed.py                 # demo accounts and data
python app.py
```
Open http://127.0.0.1:5000 (web app) or http://127.0.0.1:5000/vue (Vue client).

## Demo logins
| Role | Username | Password |
|---|---|---|
| Superadmin | `ansh` | `admin123` |
| Lab staff | `staff_A`, `staff_B`, `staff_C` | `test123` |
| Researcher | register one from the home page | your choice |

These are for demonstration only. Set a `SECRET_KEY` environment variable and change the passwords before real use.

## API documentation
All requests and responses are JSON. Log in first, then send the token with every protected request:

```
Authentication-Token: <token>
```
Tokens last 24 hours. Errors look like `{"error": "message"}` with status 400, 401, 403, 404 or 409.

### Authentication
| Method | Endpoint | Body | Access |
|---|---|---|---|
| POST | `/api/auth/register` | `username, email, name, password, role` (`staff` or `researcher`), `school` for staff | Public |
| POST | `/api/auth/login` | `username, password` → `token, user` | Public |
| GET | `/api/auth/me` | | Any role |

### Session logs
Staff only see their own school.

| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/sessions`, `/api/sessions/<id>` | Any role |
| POST | `/api/sessions` | Staff, superadmin |
| PUT, DELETE | `/api/sessions/<id>` | Superadmin |

Body: `date` (YYYY-MM-DD, defaults to today), `start_time`, `end_time` (HH:MM), `headcount`, `engagement` (0-100), `school` (superadmin only, on create). Optional: `session_type`, `notes`, `technical_issue`, `issue_description`, `time_lost_minutes`, `issue_resolved`, `called_superadmin`, `supervisor_present`, `feedback_sheets_collected`, `student_feedback_1` to `_3`. Photo upload is available in the web app only.

### Schedule proposals
| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/schedules`, `/api/schedules/<id>` | Any role |
| POST | `/api/schedules` | Staff, superadmin |
| PUT | `/api/schedules/<id>` | Proposer or superadmin, pending only |
| DELETE | `/api/schedules/<id>` | Proposer (not accepted) or superadmin |
| POST | `/api/schedules/<id>/accept`, `/reject` | The other party (staff or superadmin) |

Body: `date, start_time, end_time`, optional `topic, session_type`, `school` (superadmin only, on create). Staff must pick a date 1 to 7 days ahead.

### Users
| Method | Endpoint | Body | Access |
|---|---|---|---|
| GET | `/api/users` | | Superadmin |
| POST | `/api/users` | same as register | Superadmin |
| PUT | `/api/users/<id>` | `name, email, school` | Superadmin |
| DELETE | `/api/users/<id>` | | Superadmin; refused if the user has records |

### Example
```bash
curl -X POST http://127.0.0.1:5000/api/auth/login -H "Content-Type: application/json" -d "{\"username\":\"ansh\",\"password\":\"admin123\"}"
curl http://127.0.0.1:5000/api/sessions -H "Authentication-Token: <token>"
```
