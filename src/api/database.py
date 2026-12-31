from contextlib import contextmanager

from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session, sessionmaker

from common.env import get_env_int, get_env_optional
from .config import DATABASE_URL
from .models import Base


def _env_int_or(name: str, default: int) -> int:
    return get_env_int(name) if get_env_optional(name) else default


engine = create_engine(
    DATABASE_URL,
    future=True,
    pool_pre_ping=True,
    pool_size=_env_int_or("DB_POOL_SIZE", 5),
    max_overflow=_env_int_or("DB_MAX_OVERFLOW", 5),
    pool_timeout=_env_int_or("DB_POOL_TIMEOUT_SECONDS", 30),
    pool_recycle=_env_int_or("DB_POOL_RECYCLE_SECONDS", 1800),
)
SessionLocal = sessionmaker(
    bind=engine,
    autoflush=False,
    autocommit=False,
    expire_on_commit=False,
    class_=Session,
)


def check_database() -> None:
    with engine.connect() as connection:
        connection.execute(text("SELECT 1"))


def init_database() -> None:
    """Create the greenfield PostgreSQL schema used by the API and workers."""
    from . import campaign_models  # noqa: F401 - register campaign tables on Base.metadata

    Base.metadata.create_all(bind=engine)


def get_db():
    with SessionLocal() as db:
        yield db


@contextmanager
def db_context():
    with SessionLocal() as db:
        yield db
