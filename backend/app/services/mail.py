"""Transactional messages. The SMTP transport never logs recipients or message bodies."""

import logging
import smtplib
import ssl
import time
from email.message import EmailMessage
from email.utils import make_msgid, parseaddr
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


def deliver(config: Settings, email: str, name: str, kind: str, code: str = "") -> bool:
    log = logging.getLogger(__name__)
    mode = config.mail_mode
    if mode == "disabled":
        log.warning("Transactional mail disabled")
        return False
    try:
        msg = message(config, email, name, kind, code)
        msg["Message-ID"] = make_msgid(domain=parseaddr(config.smtp_from)[1].split("@")[-1])
    except ValueError, IndexError, AttributeError:
        log.error("Mail composition failed")
        return False
    for attempt in range(2):
        submitting = False
        accepted = False
        try:
            host, port = config.smtp_host, config.smtp_port
            client = (
                smtplib.SMTP_SSL(host, port, timeout=8, context=ssl.create_default_context())
                if config.smtp_ssl
                else smtplib.SMTP(host, port, timeout=8)
            )
            with client as smtp:
                if config.smtp_starttls:
                    smtp.starttls(context=ssl.create_default_context())
                if config.smtp_user:
                    if host.lower() == "smtp.gmail.com":
                        # SMTP.login may try another mechanism after Gmail rejects
                        # credentials, masking the 535 response as a disconnect.
                        smtp.ehlo()
                        if (
                            not (config.smtp_starttls or config.smtp_ssl)
                            or "PLAIN" not in smtp.esmtp_features.get("auth", "").split()
                        ):
                            raise smtplib.SMTPNotSupportedError("Gmail requires TLS and AUTH PLAIN")
                        smtp.user = config.smtp_user
                        smtp.password = config.smtp_password.get_secret_value()
                        smtp.auth("PLAIN", smtp.auth_plain)
                    else:
                        smtp.login(config.smtp_user, config.smtp_password.get_secret_value())
                submitting = True
                accepted = not smtp.send_message(msg)
        except smtplib.SMTPAuthenticationError as exc:
            log.error("Mail transport=%s authentication rejected SMTP %d", mode, exc.smtp_code)
            return False
        except (OSError, ValueError, smtplib.SMTPException) as exc:
            # A disconnect during DATA can mean successful acceptance. Never replay it.
            transient = isinstance(
                exc, (ConnectionError, TimeoutError, smtplib.SMTPServerDisconnected)
            ) or (isinstance(exc, smtplib.SMTPResponseException) and 400 <= exc.smtp_code < 500)
            if (
                not attempt
                and transient
                and (not submitting or isinstance(exc, smtplib.SMTPDataError))
            ):
                time.sleep(0.5)
                continue
            if not accepted:
                log.error("Mail transport=%s failure=%s", mode, type(exc).__name__)
                return False
        if accepted:
            log.info("Mail transport=%s accepted", mode)
        else:
            log.error("Mail transport=%s recipient refused", mode)
        return accepted
    return False
