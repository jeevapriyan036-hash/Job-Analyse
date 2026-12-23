"""SQLAlchemy engine and session management supporting MySQL (primary) and SQLite URLs."""

from __future__ import annotations

from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, scoped_session, sessionmaker

from app.config import Config


class Base(DeclarativeBase):
    """Declarative base for JobShield ORM models."""


def _build_engine(database_url: str):
    is_sqlite = database_url.startswith("sqlite")
    kwargs: dict = {"pool_pre_ping": True}
    if is_sqlite:
        kwargs["connect_args"] = {"check_same_thread": False}
    engine = create_engine(database_url, **kwargs)

    if is_sqlite:
        @event.listens_for(engine, "connect")
        def _set_sqlite_pragma(dbapi_connection, _connection_record):
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

    return engine


engine = _build_engine(Config.DATABASE_URL)
SessionLocal = scoped_session(
    sessionmaker(autocommit=False, autoflush=False, bind=engine)
)


def init_db() -> None:
    """Create tables if they do not exist (non-destructive)."""
    from app import models  # noqa: F401

    Base.metadata.create_all(bind=engine)


def get_db_session():
    return SessionLocal()
