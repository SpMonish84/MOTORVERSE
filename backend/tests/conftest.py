from collections.abc import Iterator
from uuid import uuid4

import pytest
import sqlalchemy as sa
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient

from app.main import app, settings
from app.seed import seed


@pytest.fixture(scope="session", autouse=True)
def database() -> Iterator[sa.Engine]:
    name = "mv_test_" + uuid4().hex
    original = settings.postgres_db
    admin = sa.create_engine(settings.url, isolation_level="AUTOCOMMIT")
    with admin.connect() as connection:
        connection.exec_driver_sql(f'CREATE DATABASE "{name}"')
    settings.postgres_db = name
    engine = sa.create_engine(settings.url)
    try:
        cfg = Config("alembic.ini")
        cfg.attributes["url"] = settings.url
        assert settings.url.database == name
        command.upgrade(cfg, "head")
        assert sa.inspect(engine).has_table("vehicles")
        command.downgrade(cfg, "base")
        assert not sa.inspect(engine).has_table("vehicles")
        command.upgrade(cfg, "head")
        with engine.begin() as db:
            assert seed(db) == 40
        yield engine
    finally:
        settings.postgres_db = original
        engine.dispose()
        with admin.connect() as connection:
            connection.exec_driver_sql(f'DROP DATABASE "{name}"')
        admin.dispose()


@pytest.fixture(autouse=True)
def disable_external_mail(monkeypatch):
    monkeypatch.setattr(settings, "smtp_host", "")


@pytest.fixture
def client(database: sa.Engine) -> Iterator[TestClient]:
    with TestClient(app, base_url="http://testserver/api/v1/") as http:
        assert app.state.engine.url.database == database.url.database
        yield http
