import secrets
from pathlib import Path

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import URL


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[3] / ".env", extra="ignore"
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
    smtp_user: str = ""
    smtp_password: SecretStr = SecretStr("")
    smtp_from: str = "MOTORVERSE <no-reply@motorverse.test>"
    otp_key: SecretStr = SecretStr("")

    def model_post_init(self, context: object) -> None:
        if not self.otp_key.get_secret_value() and self.environment == "development":
            self.otp_key = SecretStr(secrets.token_urlsafe(32))
        if len(self.otp_key.get_secret_value()) < 32:
            raise ValueError("Set a random OTP_KEY of at least 32 characters")
        if self.environment != "development" and (not self.smtp_host or not self.smtp_starttls):
            raise ValueError("Configure SMTP with STARTTLS")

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
