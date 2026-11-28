from flask import Flask, redirect
from flask_migrate import Migrate
from flask_security import Security, SQLAlchemyUserDatastore

from api import api
from config import Config
from database import upgrade_database
from models import db, User

migrate = Migrate()
security = Security()


class UserDatastore(SQLAlchemyUserDatastore):
    """Roles live in the users.role column, so there is no role table to join."""

    def find_user(self, case_insensitive=False, **kwargs):
        return User.query.filter_by(**kwargs).first()


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    db.init_app(app)
    migrate.init_app(app, db)
    # register_blueprint=False: login and registration are served by our own API.
    security.init_app(app, UserDatastore(db, User, None), register_blueprint=False)
    security.unauthn_handler(
        lambda mechanisms, headers=None: ({"error": "A valid token is required."}, 401)
    )
    app.register_blueprint(api)

    @app.route("/vue")
    def old_vue_page():
        return redirect("/")

    # Every other page is drawn by Vue Router in the browser.
    @app.route("/", defaults={"path": ""})
    @app.route("/<path:path>")
    def spa(path):
        if path == "api" or path.startswith(("api/", "_vercel/")):
            return {"error": "Not found."}, 404
        return app.send_static_file("app/index.html")

    with app.app_context():
        db.create_all()
        upgrade_database()
        seed_superadmin()

    return app


def seed_superadmin():
    """Create a default superadmin account if one doesn't already exist."""
    if User.query.filter_by(role="superadmin").first():
        return
    admin = User(username="ansh", email="ansh@edutracker.com", name="Ansh", role="superadmin")
    admin.set_password("admin123")
    db.session.add(admin)
    db.session.commit()


app = create_app()

if __name__ == "__main__":
    app.run(debug=True)
