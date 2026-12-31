from sqlalchemy import Engine, create_engine, text

from app.core.config import Settings


def open_engine(settings: Settings) -> Engine:
    return create_engine(
        settings.url,
        hide_parameters=True,
        pool_pre_ping=True,
        pool_timeout=3,
        pool_size=5,
        max_overflow=5,
        connect_args={"connect_timeout": 3, "options": "-c statement_timeout=3000"},
    )


def ping(engine: Engine) -> None:
    with engine.connect() as connection:
        connection.execute(text("SELECT 1")).scalar_one()
