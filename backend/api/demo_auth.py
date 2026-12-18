"""Demo account and session endpoints for the private preview."""

from __future__ import annotations

import json
import logging
import secrets
from typing import Any

from fastapi import APIRouter, Request, Response, status
from pydantic import BaseModel
from starlette.responses import JSONResponse

from api.preview_config import PreviewConfigError, get_preview_config
from api.sessions import SESSION_TTL_SECONDS, SessionStore

LOGGER = logging.getLogger(__name__)
SESSION_COOKIE_NAME = "demo_session"
INVALID_REQUEST_MESSAGE = "Malformed request."

router = APIRouter(prefix="/api/demo", tags=["demo"])


class AccountResponse(BaseModel):
    """Demo account response contract."""

    label: str
    email: str
    password: str


class ApiError(BaseModel):
    """Sanitized application error response."""

    code: str
    message: str


def _api_error(
    status_code: int,
    code: str,
    message: str,
) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content=ApiError(code=code, message=message).model_dump(),
        headers={"Cache-Control": "no-store"},
    )


def _host_matches(request: Request, expected_host: str) -> bool:
    return request.headers.get("host", "") == expected_host


def _origin_matches(request: Request, expected_origin: str) -> bool:
    return request.headers.get("origin", "") == expected_origin


def _is_json_request(request: Request) -> bool:
    content_type = request.headers.get("content-type", "")
    media_type = content_type.split(";", maxsplit=1)[0].strip().lower()
    return media_type == "application/json"


def _session_store(request: Request) -> SessionStore:
    store = getattr(request.app.state, "demo_sessions", None)
    if not isinstance(store, SessionStore):
        raise TypeError("Demo session store is not initialized.")

    return store


async def _read_credentials(
    request: Request,
) -> tuple[str, str] | JSONResponse:
    if not _is_json_request(request):
        return _api_error(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "invalid_request",
            INVALID_REQUEST_MESSAGE,
        )

    try:
        payload: Any = await request.json()
    except json.JSONDecodeError:
        return _api_error(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "invalid_request",
            INVALID_REQUEST_MESSAGE,
        )

    if (
        not isinstance(payload, dict)
        or not isinstance(payload.get("email"), str)
        or not isinstance(payload.get("password"), str)
    ):
        return _api_error(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "invalid_request",
            INVALID_REQUEST_MESSAGE,
        )

    return payload["email"], payload["password"]


@router.get(
    "/account",
    response_model=AccountResponse,
    responses={
        403: {"model": ApiError},
        503: {"model": ApiError},
    },
)
async def get_demo_account(request: Request) -> AccountResponse | JSONResponse:
    """Return the configured demo account only for the preview host."""

    try:
        config = get_preview_config()
    except PreviewConfigError:
        LOGGER.error("demo account config unavailable")
        return _api_error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "server_unavailable",
            "Demo account is unavailable.",
        )

    if not _host_matches(request, config.host):
        LOGGER.info("demo account denied host")
        return _api_error(
            status.HTTP_403_FORBIDDEN,
            "forbidden",
            "Request is not allowed.",
        )

    return AccountResponse(
        label=config.account.label,
        email=config.account.email,
        password=config.account.password,
    )


@router.post(
    "/session",
    response_model=None,
    responses={
        204: {"description": "Session created."},
        401: {"model": ApiError},
        403: {"model": ApiError},
        422: {"model": ApiError},
        503: {"model": ApiError},
    },
)
async def create_demo_session(request: Request) -> Response | JSONResponse:
    """Create an opaque demo session from exact configured credentials."""

    try:
        config = get_preview_config()
    except PreviewConfigError:
        LOGGER.error("demo session config unavailable")
        return _api_error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "server_unavailable",
            "Demo sign-in is unavailable.",
        )

    if not _origin_matches(request, config.origin):
        LOGGER.info("demo sign-in denied origin")
        return _api_error(
            status.HTTP_403_FORBIDDEN,
            "forbidden",
            "Request is not allowed.",
        )

    credentials = await _read_credentials(request)
    if isinstance(credentials, JSONResponse):
        LOGGER.info("demo sign-in invalid request")
        return credentials

    email, password = credentials
    email_matches = secrets.compare_digest(
        email.encode("utf-8"),
        config.account.email.encode("utf-8"),
    )
    password_matches = secrets.compare_digest(
        password.encode("utf-8"),
        config.account.password.encode("utf-8"),
    )

    if not email_matches or not password_matches:
        LOGGER.info("demo sign-in denied credentials")
        return _api_error(
            status.HTTP_401_UNAUTHORIZED,
            "invalid_credentials",
            "Invalid credentials.",
        )

    try:
        session = _session_store(request).create()
    except TypeError:
        LOGGER.error("demo session store unavailable")
        return _api_error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "server_unavailable",
            "Demo sign-in is unavailable.",
        )

    LOGGER.info("demo sign-in succeeded")
    response = Response(
        status_code=status.HTTP_204_NO_CONTENT,
        headers={"Cache-Control": "no-store"},
    )
    response.headers.append(
        "Set-Cookie",
        (
            f"{SESSION_COOKIE_NAME}={session.session_id}; "
            f"Max-Age={SESSION_TTL_SECONDS}; Path=/; "
            "Secure; HttpOnly; SameSite=Lax"
        ),
    )
    return response
