import json
import logging
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager
from time import perf_counter
from uuid import uuid4

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.v1.health import router
from app.core.config import Settings
from app.core.database import open_engine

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
app.include_router(router)


@app.middleware("http")
async def trace(request: Request, call_next: Callable[[Request], Awaitable[Response]]) -> Response:
    start = perf_counter()
    request.state.request_id = trace_id = uuid4().hex
    event = {"request_id": trace_id, "method": request.method, "path": request.url.path}
    try:
        response = await call_next(request)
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
    allow_methods=["GET"],
    expose_headers=["X-Request-ID"],
)
