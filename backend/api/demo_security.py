"""Shared demo preview security helpers."""

from __future__ import annotations

from fastapi import Request
from pydantic import BaseModel
from starlette.responses import JSONResponse

from api.sessions import SessionStore

SESSION_COOKIE_NAME = "demo_session"
INVALID_REQUEST_MESSAGE = "Malformed request."


class ApiError(BaseModel):
    """Sanitized application error response."""

    code: str
    message: str


def api_error(
    status_code: int,
    code: str,
    message: str,
) -> JSONResponse:
    """Return a no-store JSON error without sensitive details."""

    return JSONResponse(
        status_code=status_code,
        content=ApiError(code=code, message=message).model_dump(),
        headers={"Cache-Control": "no-store"},
    )


def host_matches(request: Request, expected_host: str) -> bool:
    """Return whether the request Host exactly matches preview config."""

    return request.headers.get("host", "") == expected_host


def origin_matches(request: Request, expected_origin: str) -> bool:
    """Return whether the request Origin exactly matches preview config."""

    return request.headers.get("origin", "") == expected_origin


def is_json_request(request: Request) -> bool:
    """Return whether the request Content-Type is application/json."""

    content_type = request.headers.get("content-type", "")
    media_type = content_type.split(";", maxsplit=1)[0].strip().lower()
    return media_type == "application/json"


def session_store(request: Request) -> SessionStore:
    """Return the initialized in-process demo session store."""

    store = getattr(request.app.state, "demo_sessions", None)
    if not isinstance(store, SessionStore):
        raise TypeError("Demo session store is not initialized.")

    return store


def has_valid_session(request: Request) -> bool:
    """Return whether the app session cookie maps to an unexpired record."""

    session_id = request.cookies.get(SESSION_COOKIE_NAME)
    if session_id is None:
        return False

    return session_store(request).lookup(session_id) is not None
