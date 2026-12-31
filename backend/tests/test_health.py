from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy.exc import SQLAlchemyError

from app.main import app


def test_live_and_cors():
    with TestClient(app) as client:
        origin = "http://localhost:3000"
        response = client.get("/api/v1/health", headers={"Origin": origin})
        assert response.status_code == 200 and response.json() == {"status": "ok"}
        assert response.headers["access-control-allow-origin"] == origin
        other = client.get("/api/v1/health", headers={"Origin": "https://invalid.example"})
        assert "access-control-allow-origin" not in other.headers
        assert response.headers["x-request-id"] != other.headers["x-request-id"]


def test_real_database():
    with TestClient(app) as client:
        response = client.get("/api/v1/health/ready")
        assert response.status_code == 200 and response.json() == {"status": "ok"}


def test_release_readiness(monkeypatch):
    monkeypatch.setitem(app.state._state, "secure", True)
    with TestClient(app) as client, patch.object(app.state.engine, "connect") as connect:
        revisions = connect.return_value.__enter__.return_value.scalars.return_value
        revisions.all.return_value = ["mv0006"]
        assert client.get("/api/v1/health/ready").status_code == 503
        revisions.all.return_value = ["mv0007"]
        assert client.get("/api/v1/health/ready").status_code == 200


def test_database_failure():
    with TestClient(app) as client, patch("app.api.v1.health.ping", side_effect=SQLAlchemyError):
        assert client.get("/api/v1/health/ready").status_code == 503
        assert client.get("/api/v1/health").status_code == 200


def test_unexpected_error_redacted():
    with (
        TestClient(app) as client,
        patch("app.api.v1.health.ping", side_effect=ValueError("private")),
    ):
        response = client.get("/api/v1/health/ready")
        assert response.status_code == 500 and "private" not in response.text
        assert response.json()["error"]["request_id"] == response.headers["x-request-id"]
