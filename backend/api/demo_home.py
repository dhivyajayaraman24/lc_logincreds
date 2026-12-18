"""Guarded demo home page and placeholder data endpoints."""

from __future__ import annotations

import logging
from pathlib import Path

from fastapi import APIRouter, Request, status
from fastapi.responses import FileResponse, PlainTextResponse, RedirectResponse
from pydantic import BaseModel
from starlette.responses import JSONResponse

from api.demo_security import (
    ApiError,
    api_error,
    has_valid_session,
    host_matches,
)
from api.preview_config import PreviewConfigError, get_preview_config

LOGGER = logging.getLogger(__name__)

BACKEND_ROOT = Path(__file__).resolve().parents[1]
WORKSPACE_ROOT = BACKEND_ROOT.parent
FRONTEND_INDEX = WORKSPACE_ROOT / "frontend" / "dist" / "index.html"

router = APIRouter(tags=["demo"])


class DemoOrder(BaseModel):
    """Placeholder order shown by the guarded demo home screen."""

    order: str
    status: str
    amountCents: int


class DemoHomeResponse(BaseModel):
    """Guarded placeholder data contract for the demo home screen."""

    sampleLabel: str
    orders: list[DemoOrder]


SAMPLE_ORDERS = (
    DemoOrder(order="DEMO-104", status="Completed", amountCents=12800),
    DemoOrder(order="DEMO-105", status="Pending", amountCents=6450),
    DemoOrder(order="DEMO-106", status="Completed", amountCents=9200),
)


def _unauthorized_home_api() -> JSONResponse:
    return api_error(
        status.HTTP_401_UNAUTHORIZED,
        "unauthorized",
        "Demo session is required.",
    )


@router.get("/home", include_in_schema=False, response_model=None)
def serve_home(
    request: Request,
) -> FileResponse | PlainTextResponse | RedirectResponse:
    """Serve the React shell only when the app session is valid."""

    try:
        config = get_preview_config()
        authorized = host_matches(request, config.host) and has_valid_session(
            request,
        )
    except (PreviewConfigError, TypeError):
        LOGGER.error("demo home unavailable")
        return PlainTextResponse(
            "Demo home is unavailable.",
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            headers={"Cache-Control": "no-store"},
        )

    if not authorized:
        return RedirectResponse(
            url="/login",
            status_code=status.HTTP_303_SEE_OTHER,
            headers={"Cache-Control": "no-store"},
        )

    if not FRONTEND_INDEX.is_file():
        LOGGER.error("demo home build unavailable")
        return PlainTextResponse(
            "Demo home is unavailable.",
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            headers={"Cache-Control": "no-store"},
        )

    return FileResponse(FRONTEND_INDEX)


@router.get(
    "/api/demo/home",
    response_model=DemoHomeResponse,
    responses={
        401: {"model": ApiError},
        403: {"model": ApiError},
        503: {"model": ApiError},
    },
)
async def get_demo_home(request: Request) -> DemoHomeResponse | JSONResponse:
    """Return server-owned placeholder data for a valid app session."""

    try:
        config = get_preview_config()
    except PreviewConfigError:
        LOGGER.error("demo home config unavailable")
        return api_error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "server_unavailable",
            "Demo home is unavailable.",
        )

    if not host_matches(request, config.host):
        LOGGER.info("demo home denied host")
        return api_error(
            status.HTTP_403_FORBIDDEN,
            "forbidden",
            "Request is not allowed.",
        )

    try:
        if not has_valid_session(request):
            return _unauthorized_home_api()
    except TypeError:
        LOGGER.error("demo home session store unavailable")
        return api_error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "server_unavailable",
            "Demo home is unavailable.",
        )

    try:
        return DemoHomeResponse(
            sampleLabel="Sample data",
            orders=list(SAMPLE_ORDERS),
        )
    except ValueError:
        LOGGER.exception("demo home response serialization failed")
        return api_error(
            status.HTTP_500_INTERNAL_SERVER_ERROR,
            "server_error",
            "Demo home is unavailable.",
        )
