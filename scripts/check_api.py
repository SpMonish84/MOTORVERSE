"""Validate production process configuration without connecting or printing secrets."""

import os
import sys
from email.utils import parseaddr
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def check() -> None:
    sys.path.insert(0, str(ROOT / "backend"))
    from app.core.config import Settings

    required = (
        "FRONTEND_ORIGIN POSTGRES_HOST POSTGRES_PORT POSTGRES_DB POSTGRES_USER "
        "POSTGRES_PASSWORD PGSSLROOTCERT OTP_KEY SMTP_USER SMTP_PASSWORD SMTP_FROM "
        "SMTP_HOST SMTP_PORT SMTP_STARTTLS SMTP_SSL"
    )
    for key in required.split():
        if not os.getenv(key, "").strip():
            raise SystemExit(f"Missing {key}")
    if (ROOT / ".env").exists() or any(
        os.getenv(key)
        for key in (
            "MOTORVERSE_STUDIO_PILOTS",
            "MOTORVERSE_YAMAHA_PILOT",
            "MV_ISOLATED",
            "MV_MAILPIT",
            "MV_TEST_PILOT",
        )
    ):
        raise SystemExit("Remove local configuration and pilot flags")
    if (
        os.getenv("ENVIRONMENT") != "production"
        or os.getenv("MOTORVERSE_PUBLIC_BUILD") != "1"
    ):
        raise SystemExit("Expected public production configuration")
    if (
        os.getenv("PGSSLMODE") != "verify-full"
        or not Path(os.environ["PGSSLROOTCERT"]).is_file()
    ):
        raise SystemExit("Set PostgreSQL certificate verification and install the CA")
    try:
        settings = Settings()
    except ValueError:
        raise SystemExit(
            "Invalid API configuration. Check origin, credentials and TLS."
        ) from None
    if (
        settings.smtp_host != "smtp.gmail.com"
        or settings.smtp_port != 587
        or not settings.smtp_starttls
        or parseaddr(settings.smtp_from) != ("MOTORVERSE", settings.smtp_user)
    ):
        raise SystemExit(
            "Expected STARTTLS Gmail transport with matching MOTORVERSE sender"
        )
    print("Production API settings validated offline")


if __name__ == "__main__":
    check()
