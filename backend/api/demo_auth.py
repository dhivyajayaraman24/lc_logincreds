"""Demo account and session endpoints for the private preview."""

from __future__ import annotations

import json
import logging
import secrets
from typing import Any

from fastapi import APIRouter, Request, Response, status
from pydantic import BaseModel
from starlette.responses import JSONResponse

from api.demo_security import (
    INVALID_REQUEST_MESSAGE,
    SESSION_COOKIE_NAME,
    ApiError,
    api_error,
    host_matches,
    is_json_request,
    origin_matches,
    session_store,
)
from api.preview_config import PreviewConfigError, get_preview_config
from api.sessions import SESSION_TTL_SECONDS

LOGGER = logging.getLogger(__name__)

router = APIRouter(prefix="/api/demo", tags=["demo"])


class AccountResponse(BaseModel):
    """Demo account response contract."""

    label: str
    email: str
    password: str


async def _read_credentials(
    request: Request,
) -> tuple[str, str] | JSONResponse:
    if not is_json_request(request):
        return api_error(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "invalid_request",
            INVALID_REQUEST_MESSAGE,
        )

    try:
        payload: Any = await request.json()
    except json.JSONDecodeError:
        return api_error(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "invalid_request",
            INVALID_REQUEST_MESSAGE,
        )

    if (
        not isinstance(payload, dict)
        or not isinstance(payload.get("email"), str)
        or not isinstance(payload.get("password"), str)
    ):
        return api_error(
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
        return api_error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "server_unavailable",
            "Demo account is unavailable.",
        )

    if not host_matches(request, config.host):
        LOGGER.info("demo account denied host")
        return api_error(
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
        return api_error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "server_unavailable",
            "Demo sign-in is unavailable.",
        )

    if (
        not host_matches(request, config.host)
        or not origin_matches(request, config.origin)
    ):
        LOGGER.info("demo sign-in denied origin or host")
        return api_error(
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
        return api_error(
            status.HTTP_401_UNAUTHORIZED,
            "invalid_credentials",
            "Invalid credentials.",
        )

    try:
        session = session_store(request).create()
    except TypeError:
        LOGGER.error("demo session store unavailable")
        return api_error(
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


@router.delete(
    "/session",
    response_model=None,
    responses={
        204: {"description": "Session invalidated."},
        403: {"model": ApiError},
        422: {"model": ApiError},
        503: {"model": ApiError},
    },
)
async def delete_demo_session(request: Request) -> Response | JSONResponse:
    """Invalidate only the app session named by the demo cookie."""

    try:
        config = get_preview_config()
    except PreviewConfigError:
        LOGGER.error("demo sign-out config unavailable")
        return api_error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "server_unavailable",
            "Demo sign-out is unavailable.",
        )

    if (
        not host_matches(request, config.host)
        or not origin_matches(request, config.origin)
    ):
        LOGGER.info("demo sign-out denied origin or host")
        return api_error(
            status.HTTP_403_FORBIDDEN,
            "forbidden",
            "Request is not allowed.",
        )

    if not is_json_request(request):
        LOGGER.info("demo sign-out invalid media type")
        return api_error(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "invalid_request",
            INVALID_REQUEST_MESSAGE,
        )

    body = await request.body()
    if body:
        LOGGER.info("demo sign-out unexpected body")
        return api_error(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "invalid_request",
            INVALID_REQUEST_MESSAGE,
        )

    session_id = request.cookies.get(SESSION_COOKIE_NAME)
    if session_id is not None:
        try:
            session_store(request).invalidate(session_id)
        except TypeError:
            LOGGER.error("demo sign-out session store unavailable")
            return api_error(
                status.HTTP_503_SERVICE_UNAVAILABLE,
                "server_unavailable",
                "Demo sign-out is unavailable.",
            )

    LOGGER.info("demo sign-out succeeded")
    response = Response(
        status_code=status.HTTP_204_NO_CONTENT,
        headers={"Cache-Control": "no-store"},
    )
    response.headers.append(
        "Set-Cookie",
        (
            f"{SESSION_COOKIE_NAME}=; Max-Age=0; Path=/; "
            "Secure; HttpOnly; SameSite=Lax"
        ),
    )
    return response
