"""Transactional messages. The SMTP transport never logs recipients or message bodies."""

import logging
import smtplib
import ssl
from email.message import EmailMessage
from html import escape

from app.core.config import Settings


def message(config: Settings, email: str, name: str, kind: str, code: str = "") -> EmailMessage:
    first = " ".join(name.split()).split(" ")[0] or "Driver"
    if kind == "welcome":
        subject = f"Welcome to MOTORVERSE, {first}!"
        title = "YOU’RE IN."
        copy = (
            "Welcome to MOTORVERSE — Two Wheels. Four Wheels. One Passion.\n\n"
            "Explore cars and motorcycles, follow Yamaha’s R-Series and MotoGP history, "
            "and compare the engineering behind each machine. Save your favourites in your personal garage."
        )
        button = "EXPLORE MOTORVERSE"
        path = "/"
    elif kind == "otp":
        title = subject = "Your MOTORVERSE reset code"
        copy = f"Your six-digit code is {code}. It expires in five minutes. Never share this code. If you did not request it, ignore this email."
        button = ""
        path = ""
    else:
        title = subject = "Your MOTORVERSE password has changed"
        copy = "Your password was successfully changed. If this was not you, reset your password immediately."
        button = "SIGN IN"
        path = "/login"
    url = config.frontend_origin.rstrip("/") + path
    msg = EmailMessage()
    msg["From"] = config.smtp_from
    msg["To"] = email
    msg["Subject"] = subject
    cta = f"{button}  {url}\n\n" if button else ""
    msg.set_content(f"MOTORVERSE\n{title}\n\nHi {first},\n\n{copy}\n\n{cta}Team MOTORVERSE")
    link = (
        f'<a href="{escape(url)}" style="display:inline-block;background:#d51622;padding:16px 20px;color:white;font-weight:bold;text-decoration:none">{button}</a>'
        if button
        else ""
    )
    msg.add_alternative(
        f"""<!doctype html><html lang="en"><meta name="viewport" content="width=device-width">
    <body style="margin:0;background:#08090b;color:#fff;font:17px/1.6 Arial,sans-serif">
    <div style="padding:32px 6%;max-width:540px;margin:auto;border-top:5px solid #ef2836">
    <b style="letter-spacing:2px;font-style:italic">MOTOR<span style="color:#ff454d">VERSE</span></b>
    <h1 style="font-size:30px;line-height:1.12">{escape(title)}</h1>
    <p>Hi {escape(first)},</p><p>{escape(copy).replace(chr(10), "<br>")}</p>
    {link}<p style="color:#ccc">See you on the road,<br>Team MOTORVERSE</p></div></body></html>""",
        subtype="html",
    )
    return msg


def deliver(config: Settings, email: str, name: str, kind: str, code: str = "") -> None:
    if not config.smtp_host:
        return
    try:
        msg = message(config, email, name, kind, code)
        with smtplib.SMTP(config.smtp_host, config.smtp_port, timeout=8) as smtp:
            if config.smtp_starttls:
                smtp.starttls(context=ssl.create_default_context())
            elif config.environment != "development" or config.smtp_user:
                raise ValueError("TLS required")
            if config.smtp_user:
                smtp.login(config.smtp_user, config.smtp_password.get_secret_value())
            smtp.send_message(msg)
    except OSError, ValueError, smtplib.SMTPException:
        logging.getLogger(__name__).error("Transactional email delivery failed")
