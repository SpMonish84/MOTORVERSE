"""Run the booking browser scenario against a disposable PostgreSQL database."""

import os
import subprocess
import sys
from time import sleep
from urllib.error import URLError
from urllib.request import urlopen
from uuid import uuid4

import sqlalchemy as sa
from alembic import command
from alembic.config import Config

from app.appointments import calendar
from app.heritage import import_heritage
from app.main import settings
from app.seed import seed


def run():
    name = "mv_test_" + uuid4().hex
    admin = sa.create_engine(settings.url, isolation_level="AUTOCOMMIT")
    with admin.connect() as c:
        c.exec_driver_sql(f'CREATE DATABASE "{name}"')
    try:
        cfg = Config("alembic.ini")
        url = settings.url.set(database=name)
        cfg.attributes["url"] = url
        command.upgrade(cfg, "head")
        db = sa.create_engine(url)
        with db.begin() as conn:
            seed(conn)
            import_heritage(conn)
            calendar(conn)
        db.dispose()
        env = dict(os.environ, POSTGRES_DB=name, MV_ISOLATED="1", MV_PYTHON=sys.executable)
        tests = ["booking.spec.ts", "workshop.spec.ts", "account.spec.ts"]
        if env.get("MOTORVERSE_YAMAHA_PILOT") == "1":
            tests = ["yamaha-pilot.spec.ts"]
        if env.get("MOTORVERSE_STUDIO_PILOTS") == "1":
            tests = ["studio-pilots.spec.ts"]
        if env.get("MV_MAILPIT") == "1":
            env.update(
                SMTP_HOST="127.0.0.1",
                SMTP_PORT="1025",
                SMTP_STARTTLS="false",
                SMTP_SSL="false",
                SMTP_FROM="MOTORVERSE <no-reply@motorverse.test>",
                SMTP_USER="",
                SMTP_PASSWORD="",
            )
            tests.append("recovery.spec.ts")
        with subprocess.Popen(
            [
                sys.executable,
                "-m",
                "uvicorn",
                "app.main:app",
                "--host",
                "127.0.0.1",
                "--port",
                "8110",
                "--no-access-log",
            ],
            env=env,
        ) as server:
            try:
                for _ in range(60):
                    if server.poll() is not None:
                        raise RuntimeError("Test API failed")
                    try:
                        with urlopen("http://127.0.0.1:8110/api/v1/health/ready", timeout=1):
                            break
                    except URLError:
                        sleep(0.2)
                else:
                    raise RuntimeError("API timeout")
                if server.poll() is not None:
                    raise RuntimeError("Port unavailable")
                subprocess.run(
                    ["npm.cmd" if os.name == "nt" else "npm", "test", "--", *tests],
                    cwd="../frontend",
                    env=env,
                    check=True,
                )
            finally:
                server.terminate()
    finally:
        with admin.connect() as c:
            c.exec_driver_sql(f'DROP DATABASE "{name}" WITH (FORCE)')


if __name__ == "__main__":
    run()
