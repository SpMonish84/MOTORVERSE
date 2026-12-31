import secrets
from email.utils import parseaddr
from pathlib import Path
from urllib.parse import urlsplit

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import URL


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        hide_input_in_errors=True,
        env_file=Path(__file__).resolve().parents[3] / ".env",
        extra="ignore",
    )
    environment: str = "development"
    postgres_user: str
    postgres_password: SecretStr
    postgres_db: str = "motorverse_db"
    postgres_host: str = "127.0.0.1"
    postgres_port: int = 5432
    frontend_origin: str = "http://localhost:3000"

    smtp_host: str = ""
    smtp_port: int = 587
    smtp_starttls: bool = True
    smtp_ssl: bool = False
    smtp_user: str = ""
    smtp_password: SecretStr = SecretStr("")
    smtp_from: str = "MOTORVERSE <no-reply@motorverse.test>"
    otp_key: SecretStr = SecretStr("")

    def model_post_init(self, context: object) -> None:
        if self.environment != "development":
            origin = urlsplit(self.frontend_origin)
            if (
                origin.scheme != "https"
                or not origin.hostname
                or origin.username is not None
                or origin.port == 0
                or self.frontend_origin != f"https://{origin.netloc}"
                or any(c.isspace() or c == chr(92) for c in self.frontend_origin)
            ):
                raise ValueError("FRONTEND_ORIGIN must be a bare HTTPS origin")
        if not self.otp_key.get_secret_value() and self.environment == "development":
            self.otp_key = SecretStr(secrets.token_urlsafe(32))
        if len(self.otp_key.get_secret_value()) < 32:
            raise ValueError("Set a random OTP_KEY of at least 32 characters")
        if self.mail_mode != "external":
            if (
                self.environment != "development"
                or self.smtp_user
                or self.smtp_password.get_secret_value()
            ):
                raise ValueError("Local capture requires development and no SMTP credentials")
            return
        sender = parseaddr(self.smtp_from)[1]
        if (
            self.smtp_ssl == self.smtp_starttls
            or not 1 <= self.smtp_port <= 65535
            or not self.smtp_user.strip()
            or not self.smtp_password.get_secret_value()
            or "@" not in sender
            or sender.lower().endswith((".test", ".invalid", "@localhost"))
            or any(c in self.smtp_from for c in "\r\n")
        ):
            raise ValueError("External SMTP requires TLS, credentials and a verified sender")

    @property
    def mail_mode(self) -> str:
        if not self.smtp_host.strip():
            return "disabled"
        if self.smtp_host.lower() in {"localhost", "127.0.0.1", "::1", "mailpit"}:
            return "capture"
        return "external"

    @property
    def url(self) -> URL:
        return URL.create(
            "postgresql+psycopg",
            username=self.postgres_user,
            password=self.postgres_password.get_secret_value(),
            host=self.postgres_host,
            port=self.postgres_port,
            database=self.postgres_db,
        )
