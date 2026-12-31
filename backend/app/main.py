import json
import logging
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager
from time import perf_counter
from uuid import uuid4

from fastapi import FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from app.api.v1.accounts import router as accounts
from app.api.v1.admin import router as admin
from app.api.v1.catalog import router as catalog
from app.api.v1.health import router
from app.api.v1.recovery import router as recovery
from app.api.v1.reservations import router as reservations
from app.api.v1.workshop import router as workshop
from app.core.config import Settings
from app.core.database import open_engine
from app.services.accounts import POLICY

settings = Settings()  # pyright: ignore[reportCallIssue]
logger = logging.getLogger("motorverse")
logger.setLevel(logging.INFO)
logger.addHandler(logging.StreamHandler())
logger.propagate = False


@asynccontextmanager
async def lifespan(application: FastAPI) -> AsyncIterator[None]:
    engine = open_engine(settings)
    application.state.engine = engine
    try:
        yield
    finally:
        engine.dispose()


app = FastAPI(title="MOTORVERSE", version="1.0.0", lifespan=lifespan)
app.state.settings = settings
app.state.secure = settings.environment != "development"
app.state.cookie = ("__Host-" if app.state.secure else "") + "mv_session"
app.state.origins = {settings.frontend_origin}
if not app.state.secure:
    app.state.origins.update(
        {"http://127.0.0.1:3000", "http://127.0.0.1:3105", "http://localhost:3000"}
    )
app.include_router(accounts)
app.include_router(workshop)
app.include_router(recovery)
app.include_router(admin)
app.include_router(reservations)
app.include_router(router)
app.include_router(catalog)


def failure(request: Request, status: int, message: str) -> JSONResponse:
    return JSONResponse(
        {
            "error": {
                "code": f"http_{status}",
                "message": message,
                "request_id": request.state.request_id,
            }
        },
        status_code=status,
    )


@app.exception_handler(HTTPException)
async def http_error(request: Request, exc: HTTPException) -> JSONResponse:
    return failure(request, exc.status_code, str(exc.detail))


@app.exception_handler(RequestValidationError)
async def invalid(request: Request, exc: RequestValidationError) -> JSONResponse:
    if request.url.path in (
        "/api/v1/auth/register",
        "/api/v1/account/password",
        "/api/v1/auth/recovery/reset",
    ) and any(error["loc"] == ("body", "password") for error in exc.errors()):
        return failure(request, 422, POLICY)
    return failure(request, 422, "Invalid request parameters")


async def bounded(
    request: Request, call_next: Callable[[Request], Awaitable[Response]]
) -> Response:
    if len(request.scope["query_string"]) > 4096:
        return failure(request, 414, "Query too long")
    if request.method == "POST":
        length = request.headers.get("content-length", "")
        if not length.isdecimal() or len(length) > 8 or int(length) > 65536:
            return failure(request, 413, "Supply a body up to 64 KiB")
    return await call_next(request)


@app.middleware("http")
async def trace(request: Request, call_next: Callable[[Request], Awaitable[Response]]) -> Response:
    start = perf_counter()
    request.state.request_id = trace_id = uuid4().hex
    event = {"request_id": trace_id, "method": request.method}
    try:
        response = await bounded(request, call_next)
    except Exception as exc:  # noqa: BLE001 - redact errors at the HTTP boundary
        event["exception"] = type(exc).__name__
        response = JSONResponse(
            {
                "error": {
                    "code": "internal_error",
                    "message": "Request failed",
                    "request_id": trace_id,
                }
            },
            status_code=500,
        )
    response.headers["X-Request-ID"] = trace_id
    response.headers["Cache-Control"] = "no-store"
    event["path"] = getattr(request.scope.get("route"), "path", "unmatched")
    logger.info(
        json.dumps(
            {
                **event,
                "status": response.status_code,
                "duration_ms": round((perf_counter() - start) * 1000, 2),
            }
        )
    )
    return response


app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin],
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    expose_headers=["X-Request-ID"],
)
