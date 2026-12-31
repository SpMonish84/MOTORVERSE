from typing import Literal

from fastapi import APIRouter, Request, Response
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.core.database import ping

router = APIRouter(prefix="/api/v1/health", tags=["health"])


class Health(BaseModel):
    status: Literal["ok", "unavailable"]


@router.get("")
def live() -> Health:
    return Health(status="ok")


@router.get("/ready", responses={503: {"model": Health}})
def ready(request: Request, response: Response) -> Health:
    try:
        if request.app.state.secure:
            with request.app.state.engine.connect() as conn:
                if conn.scalars(text("SELECT version_num FROM alembic_version")).all() != [
                    "mv0007"
                ]:
                    response.status_code = 503
                    return Health(status="unavailable")
        else:
            ping(request.app.state.engine)
    except SQLAlchemyError:
        response.status_code = 503
        return Health(status="unavailable")
    return Health(status="ok")
