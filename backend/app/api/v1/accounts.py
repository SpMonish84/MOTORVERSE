import secrets
from collections.abc import Iterator
from typing import Annotated
from uuid import UUID

import sqlalchemy as sa
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, Response
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.models.catalog import builds as b
from app.models.catalog import garage as g
from app.models.catalog import limits as l
from app.models.catalog import sessions as s
from app.models.catalog import users as u
from app.services import accounts as a
from app.services import mail

router = APIRouter(prefix="/api/v1")


def connection(req: Request) -> Iterator[Session]:
    with Session(req.app.state.engine) as db:
        yield db
        db.commit()


DB = Annotated[Session, Depends(connection, scope="function")]


def member(req: Request, db: DB):
    user = a.current(req, db) if req.method == "GET" else a.csrf(req, db)
    if not user:
        raise HTTPException(401, "Sign in required")
    db.execute(s.update().where(s.c.id == user.sid).values(last_seen_at=sa.func.now()))
    return user


User = Annotated[sa.RowMapping, Depends(member, scope="function")]


@router.get("/auth/csrf")
def bootstrap(req: Request, res: Response, db: DB):
    key = req.app.state.cookie
    user = a.current(req, db)
    if user:
        token = req.cookies[key]
        db.execute(s.update().where(s.c.id == user.sid).values(last_seen_at=sa.func.now()))
    else:
        if key in req.cookies:
            a.cookie(req, res, "", "", 0)
        token = req.cookies.get(key + "_guest") or secrets.token_urlsafe(32)
        a.cookie(req, res, "_guest", token, 3600)
    return {"token": a.digest("csrf:" + token), "account": a.snapshot(db, user) if user else None}


@router.get("/account")
def account(db: DB, user: User):
    return a.snapshot(db, user)


def authenticate(req: Request, res: Response, db: Session, data: a.Login | a.Register):
    a.csrf(req, db)
    a.throttle(db, "ip:" + (req.client.host if req.client else "unknown"), 30)
    key = a.throttle(db, "email:" + data.email, 5)
    if isinstance(data, a.Register):
        with a.workers:
            encoded = a.hasher.hash(data.password)
        uid = db.scalar(
            insert(u)
            .values(
                email_normalized=data.email,
                phone=data.phone,
                display_name=data.display_name,
                password_hash=encoded,
                role="member",
            )
            .on_conflict_do_nothing()
            .returning(u.c.id)
        )
        if not uid:
            db.commit()
            raise HTTPException(400, a.invalid)
    else:
        row = db.execute(
            sa.select(u)
            .where(
                (u.c.phone if "@" not in data.email else u.c.email_normalized) == data.email,
                u.c.disabled_at.is_(None),
            )
            .with_for_update()
        ).first()
        a.verify(db, row.password_hash if row else a.dummy, data.password)
        if not row:
            raise HTTPException(401, a.invalid)
        uid = row.id
    db.execute(l.delete().where(l.c.bucket == key))
    a.rotate(req, res, db, uid)
    return {"id": uid}


@router.post("/auth/login")
def login(req: Request, res: Response, db: DB, data: a.Login):
    return authenticate(req, res, db, data)


@router.post("/auth/register", status_code=201)
def register(req: Request, res: Response, db: DB, data: a.Register, tasks: BackgroundTasks):
    if data.confirm != data.password:
        raise HTTPException(422, "Passwords must match.")
    result = authenticate(req, res, db, data)
    tasks.add_task(mail.deliver, req.app.state.settings, data.email, data.display_name, "welcome")
    return result


@router.post("/auth/logout")
@router.post("/auth/logout-all")
def logout(req: Request, res: Response, db: DB, user: User):
    condition = s.c.user_id == user.id if req.url.path.endswith("-all") else s.c.id == user.sid
    db.execute(s.update().where(condition).values(revoked_at=sa.func.now()))
    a.cookie(req, res, "", "", 0)
    return {"ok": True}


@router.post("/account/delete")
def delete_account(req: Request, res: Response, db: DB, user: User, data: a.Deletion):
    a.erase(db, user.id, data)
    for suffix in ("", "_guest", "_reset"):
        a.cookie(req, res, suffix, "", 0)
    return {"ok": True}


@router.post("/account/profile")
def profile(db: DB, user: User, data: a.Profile):
    db.execute(u.update().where(u.c.id == user.id).values(display_name=data.display_name))
    return data


@router.post("/account/password")
def password(
    req: Request, res: Response, db: DB, user: User, data: a.Change, tasks: BackgroundTasks
):
    key = a.throttle(db, "password:" + str(user.id), 5)
    a.verify(
        db, str(db.scalar(sa.select(u.c.password_hash).where(u.c.id == user.id))), data.current
    )
    if data.current == data.password:
        raise HTTPException(422, "Choose a different password")
    db.execute(l.delete().where(l.c.bucket == key))
    with a.workers:
        encoded = a.hasher.hash(data.password)
    db.execute(
        u.update()
        .where(u.c.id == user.id)
        .values(password_hash=encoded, otp_digest=None, reset_digest=None, reset_until=None)
    )
    db.execute(s.update().where(s.c.user_id == user.id).values(revoked_at=sa.func.now()))
    tasks.add_task(mail.deliver, req.app.state.settings, user.email, user.display_name, "changed")
    a.rotate(req, res, db, user.id)
    return {"ok": True}


@router.post("/account/import")
def transfer(db: DB, user: User, data: a.Import):
    a.save(db, user.id, data, True)
    return {"ok": True}


@router.post("/account/garage/{vid}")
def bookmark(db: DB, user: User, vid: UUID):
    a.save(db, user.id, a.Import(vehicles=[vid], builds=[]), False)
    return {"ok": True}


@router.post("/account/garage/{vid}/remove")
def remove(db: DB, user: User, vid: UUID):
    db.execute(
        g.delete().where(
            g.c.user_id == user.id, g.c.vehicle_id == vid, g.c.configuration_id.is_(None)
        )
    )
    return {"ok": True}


@router.post("/account/builds")
def create(db: DB, user: User, data: a.Build):
    a.save(db, user.id, a.Import(vehicles=[], builds=[data]), False)
    return {"ok": True}


class Rename(a.Input):
    name: a.Name


@router.post("/account/builds/{bid}/rename")
def rename(db: DB, user: User, bid: UUID, data: Rename):
    if not db.scalar(
        b.update()
        .where(b.c.user_id == user.id, b.c.id == bid)
        .values(name=data.name)
        .returning(b.c.id)
    ):
        raise HTTPException(404, "Build unavailable")
    return data


@router.post("/account/builds/{bid}/delete")
def delete(db: DB, user: User, bid: UUID):
    if not db.scalar(b.delete().where(b.c.user_id == user.id, b.c.id == bid).returning(b.c.id)):
        raise HTTPException(404, "Build unavailable")
    return {"ok": True}
