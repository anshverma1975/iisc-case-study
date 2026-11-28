"""Brings an older database up to date without losing any data."""
import uuid

from sqlalchemy import inspect, text

from models import db, User


def upgrade_database():
    inspector = inspect(db.engine)
    quote = db.engine.dialect.identifier_preparer.quote
    for table in db.metadata.sorted_tables:
        existing = {c["name"] for c in inspector.get_columns(table.name)}
        for column in table.columns:
            if column.name not in existing:
                column_type = column.type.compile(db.engine.dialect)
                db.session.execute(text(
                    f"ALTER TABLE {quote(table.name)} ADD COLUMN {quote(column.name)} {column_type}"
                ))
    db.session.execute(text(
        "CREATE UNIQUE INDEX IF NOT EXISTS ix_users_fs_uniquifier ON users (fs_uniquifier)"
    ))
    db.session.commit()

    for user in User.query.filter(User.fs_uniquifier.is_(None)).all():
        user.fs_uniquifier = uuid.uuid4().hex
        user.active = True
    db.session.commit()
