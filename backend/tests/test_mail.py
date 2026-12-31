import smtplib
from unittest.mock import MagicMock

import pytest
from pydantic import ValidationError

from app.core.config import Settings
from app.main import settings
from app.services import mail


def external(**options) -> Settings:
    values = settings.model_dump()
    values.update(
        environment="production",
        frontend_origin="https://motorverse.example.org",
        smtp_host="smtp.example.org",
        smtp_port=587,
        smtp_user="test-user",
        smtp_password="test-only",
        smtp_from="MOTORVERSE <sender@example.org>",
        smtp_starttls=True,
        smtp_ssl=False,
    )
    values.update(options)
    return Settings(**values)


@pytest.mark.parametrize(
    "options",
    [
        {"frontend_origin": "http://motorverse.example.org"},
        {"frontend_origin": "https://motorverse.example.org/path"},
        {"frontend_origin": "https://user@motorverse.example.org"},
        {"smtp_host": "127.0.0.1"},
        {"smtp_starttls": False},
        {"smtp_password": ""},
        {"smtp_ssl": True},
        {"smtp_from": "no-reply@motorverse.test"},
    ],
)
def test_invalid_provider(options):
    with pytest.raises(ValidationError):
        external(**options)


@pytest.mark.parametrize("implicit", [True, False])
def test_transport(monkeypatch, implicit):
    connection = MagicMock()
    client = connection.__enter__.return_value
    client.send_message.return_value = {}
    factory = MagicMock(side_effect=[TimeoutError(), connection])
    monkeypatch.setattr(smtplib, "SMTP_SSL" if implicit else "SMTP", factory)
    monkeypatch.setattr(mail.time, "sleep", lambda _: None)
    config = external(
        smtp_ssl=implicit, smtp_starttls=not implicit, smtp_port=465 if implicit else 587
    )
    assert mail.deliver(config, "driver@example.test", "Rae Jones", "welcome")
    assert factory.call_count == 2
    assert client.starttls.call_count == int(not implicit)
    client.login.assert_called_once_with("test-user", "test-only")
    client.send_message.assert_called_once()
    msg = client.send_message.call_args.args[0]
    assert "Rae" in msg.get_body(("plain",)).get_content()
    assert "Rae" in msg.get_body(("html",)).get_content()


def test_no_ambiguous_retry_or_leaks(monkeypatch, caplog):
    factory = MagicMock()
    client = factory.return_value.__enter__.return_value
    monkeypatch.setattr(smtplib, "SMTP", factory)
    client.send_message.side_effect = smtplib.SMTPServerDisconnected("driver@example.test 123456")
    assert not mail.deliver(external(), "driver@example.test", "Rae", "otp", "123456")
    client.send_message.assert_called_once()
    client.login.side_effect = smtplib.SMTPAuthenticationError(535, b"test-only")
    assert not mail.deliver(external(), "driver@example.test", "Rae", "welcome")
    assert factory.call_count == 2
    assert all(x not in caplog.text for x in ("123456", "driver@example.test", "test-only"))


@pytest.mark.parametrize("rejected", [True, False])
def test_gmail_starttls(monkeypatch, caplog, rejected):
    factory = MagicMock()
    client = factory.return_value.__enter__.return_value
    monkeypatch.setattr(smtplib, "SMTP", factory)
    client.esmtp_features = {"auth": " LOGIN PLAIN"}
    client.send_message.return_value = {}
    if rejected:
        client.auth.side_effect = smtplib.SMTPAuthenticationError(535, b"test-only")
    assert (
        mail.deliver(
            external(smtp_host="smtp.gmail.com"), "driver@example.test", "Driver", "welcome"
        )
        is not rejected
    )
    assert factory.call_count == 1
    assert [c[0] for c in client.method_calls][:3] == ["starttls", "ehlo", "auth"]
    client.auth.assert_called_once_with("PLAIN", client.auth_plain)
    client.login.assert_not_called()
    assert client.send_message.call_count == int(not rejected)
    if rejected:
        assert "535" in caplog.text and "test-only" not in caplog.text
