"""Tests for the runtime demo account, sign-in, and session contract."""

from __future__ import annotations

import logging
import os
from collections.abc import AsyncIterator, Iterator
from pathlib import Path
from unittest.mock import patch

import httpx
import pytest
import pytest_asyncio

from api.demo_auth import SESSION_COOKIE_NAME
from api.main import app
from api.sessions import SESSION_TTL_SECONDS, SessionStore

RUN_ID = "acb74594ce2448ea90fd6b38e965f213"
TASK_ID = "TASK-003"
AC_ID = "AC-005"
PREVIEW_ORIGIN = "https://preview.example.test"
WRONG_ORIGIN = "https://wrong.example.test"
DEMO_EMAIL = "reviewer.demo@example.test"
WRONG_EMAIL = "other.demo@example.test"
NON_STRING_CREDENTIAL = 12345
REPO_ROOT = Path(__file__).resolve().parents[2]


class ControlledClock:
    """Mutable integer clock used to exercise session expiry boundaries."""

    def __init__(self, now: int) -> None:
        self.now = now

    def time(self) -> int:
        """Return the configured clock value."""

        return self.now


def _configured_phrase() -> str:
    return " exact demo passphrase "


def _trimmed_phrase() -> str:
    return _configured_phrase().strip()


def _credential_body(email: str, password: object) -> dict[str, object]:
    return {
        "email": email,
        "password": password,
    }


def _demo_credentials() -> dict[str, str]:
    return {
        "PREVIEW_ORIGIN": PREVIEW_ORIGIN,
        "DEMO_EMAIL": DEMO_EMAIL,
        "DEMO_PASSWORD": _configured_phrase(),
    }


def _demo_log_output(
    caplog: pytest.LogCaptureFixture,
    logger_name: str = "api.demo_auth",
) -> str:
    return "\n".join(
        record.getMessage()
        for record in caplog.records
        if record.name == logger_name
    )


@pytest.fixture(autouse=True)
def isolated_demo_config() -> Iterator[None]:
    with patch.dict(os.environ, _demo_credentials(), clear=False):
        app.state.demo_sessions = SessionStore()
        yield
        app.state.demo_sessions = SessionStore()


@pytest_asyncio.fixture
async def client() -> AsyncIterator[httpx.AsyncClient]:
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(
        transport=transport,
        base_url=PREVIEW_ORIGIN,
    ) as async_client:
        yield async_client


@pytest.mark.asyncio
async def test_account_returns_exact_configured_values_for_preview_host(
    client: httpx.AsyncClient,
) -> None:
    """run_id=acb74594ce2448ea90fd6b38e965f213; task_id=TASK-003;
    AC-005 verifies GET /api/demo/account returns the exact synthetic demo
    values only through the configured preview host contract.
    """

    response = await client.get("/api/demo/account")
    wrong_host_response = await client.get(
        "/api/demo/account",
        headers={"Host": "wrong.example.test"},
    )

    assert response.status_code == 200  # nosec B101
    assert response.headers["cache-control"] == "no-store"  # nosec B101
    assert response.json() == {  # nosec B101
        "label": "Demo",
        "email": DEMO_EMAIL,
        "password": _configured_phrase(),
    }

    assert wrong_host_response.status_code == 403  # nosec B101
    assert wrong_host_response.json() == {  # nosec B101
        "code": "forbidden",
        "message": "Request is not allowed.",
    }
    assert DEMO_EMAIL not in wrong_host_response.text  # nosec B101
    assert _configured_phrase() not in wrong_host_response.text  # nosec B101


@pytest.mark.asyncio
async def test_session_rejects_mismatches_then_allows_retry_with_exact_pair(
    client: httpx.AsyncClient,
    caplog: pytest.LogCaptureFixture,
) -> None:
    """run_id=acb74594ce2448ea90fd6b38e965f213; task_id=TASK-003;
    AC-005 verifies both credential mismatch cases, exact password matching,
    and retry success after a failed sign-in attempt.
    """

    caplog.set_level(logging.INFO, logger="api.demo_auth")
    wrong_email_response = await client.post(
        "/api/demo/session",
        headers={"Origin": PREVIEW_ORIGIN},
        json=_credential_body(WRONG_EMAIL, _configured_phrase()),
    )
    wrong_password_response = await client.post(
        "/api/demo/session",
        headers={"Origin": PREVIEW_ORIGIN},
        json=_credential_body(DEMO_EMAIL, _trimmed_phrase()),
    )
    retry_response = await client.post(
        "/api/demo/session",
        headers={"Origin": PREVIEW_ORIGIN},
        json=_credential_body(DEMO_EMAIL, _configured_phrase()),
    )

    for response in (wrong_email_response, wrong_password_response):
        assert response.status_code == 401  # nosec B101
        assert response.json() == {  # nosec B101
            "code": "invalid_credentials",
            "message": "Invalid credentials.",
        }
        assert DEMO_EMAIL not in response.text  # nosec B101
        assert _configured_phrase() not in response.text  # nosec B101
        assert WRONG_EMAIL not in response.text  # nosec B101
        assert _trimmed_phrase() not in response.text  # nosec B101

    assert retry_response.status_code == 204  # nosec B101
    assert retry_response.text == ""  # nosec B101

    log_output = _demo_log_output(caplog)
    assert "demo sign-in denied credentials" in log_output  # nosec B101
    assert "demo sign-in succeeded" in log_output  # nosec B101
    assert DEMO_EMAIL not in log_output  # nosec B101
    assert _configured_phrase() not in log_output  # nosec B101
    assert WRONG_EMAIL not in log_output  # nosec B101
    assert _trimmed_phrase() not in log_output  # nosec B101


@pytest.mark.asyncio
async def test_session_requires_configured_origin_and_safe_request_shape(
    client: httpx.AsyncClient,
) -> None:
    """run_id=acb74594ce2448ea90fd6b38e965f213; task_id=TASK-003;
    AC-005 verifies absent/wrong Origin and malformed requests return
    sanitized errors without credential echoes or framework details.
    """

    missing_origin_response = await client.post(
        "/api/demo/session",
        json=_credential_body(DEMO_EMAIL, _configured_phrase()),
    )
    wrong_origin_response = await client.post(
        "/api/demo/session",
        headers={"Origin": WRONG_ORIGIN},
        json=_credential_body(DEMO_EMAIL, _configured_phrase()),
    )
    malformed_response = await client.post(
        "/api/demo/session",
        headers={"Origin": PREVIEW_ORIGIN},
        json=_credential_body(DEMO_EMAIL, NON_STRING_CREDENTIAL),
    )
    non_json_response = await client.post(
        "/api/demo/session",
        headers={
            "Content-Type": "text/plain",
            "Origin": PREVIEW_ORIGIN,
        },
        content=f"{DEMO_EMAIL}:{_configured_phrase()}",
    )

    for response in (missing_origin_response, wrong_origin_response):
        assert response.status_code == 403  # nosec B101
        assert response.json() == {  # nosec B101
            "code": "forbidden",
            "message": "Request is not allowed.",
        }

    for response in (malformed_response, non_json_response):
        assert response.status_code == 422  # nosec B101
        assert response.json() == {  # nosec B101
            "code": "invalid_request",
            "message": "Malformed request.",
        }
        assert "detail" not in response.text  # nosec B101

    for response in (
        missing_origin_response,
        wrong_origin_response,
        malformed_response,
        non_json_response,
    ):
        assert response.headers["cache-control"] == "no-store"  # nosec B101
        assert DEMO_EMAIL not in response.text  # nosec B101
        assert _configured_phrase() not in response.text  # nosec B101
        assert str(NON_STRING_CREDENTIAL) not in response.text  # nosec B101


@pytest.mark.asyncio
async def test_session_issues_secure_host_only_no_store_cookie(
    client: httpx.AsyncClient,
) -> None:
    """run_id=acb74594ce2448ea90fd6b38e965f213; task_id=TASK-003;
    AC-005 verifies valid sign-in creates the required no-store, host-only,
    secure, HttpOnly, SameSite=Lax session cookie.
    """

    response = await client.post(
        "/api/demo/session",
        headers={"Origin": PREVIEW_ORIGIN},
        json=_credential_body(DEMO_EMAIL, _configured_phrase()),
    )

    cookie_header = response.headers["set-cookie"]
    assert response.status_code == 204  # nosec B101
    assert response.headers["cache-control"] == "no-store"  # nosec B101
    assert SESSION_COOKIE_NAME in response.cookies  # nosec B101
    assert f"{SESSION_COOKIE_NAME}=" in cookie_header  # nosec B101
    assert "Max-Age=3600" in cookie_header  # nosec B101
    assert "Path=/" in cookie_header  # nosec B101
    assert "Secure" in cookie_header  # nosec B101
    assert "HttpOnly" in cookie_header  # nosec B101
    assert "SameSite=Lax" in cookie_header  # nosec B101
    assert "Domain=" not in cookie_header  # nosec B101


@pytest.mark.asyncio
async def test_session_server_5xx_is_sanitized_without_credentials(
    client: httpx.AsyncClient,
    caplog: pytest.LogCaptureFixture,
) -> None:
    """run_id=acb74594ce2448ea90fd6b38e965f213; task_id=TASK-003;
    AC-005 verifies server-side session failures return a safe 5xx response
    without echoing submitted credentials.
    """

    app.state.demo_sessions = object()
    caplog.set_level(logging.ERROR, logger="api.demo_auth")
    response = await client.post(
        "/api/demo/session",
        headers={"Origin": PREVIEW_ORIGIN},
        json=_credential_body(DEMO_EMAIL, _configured_phrase()),
    )

    assert response.status_code == 503  # nosec B101
    assert response.headers["cache-control"] == "no-store"  # nosec B101
    assert response.json() == {  # nosec B101
        "code": "server_unavailable",
        "message": "Demo sign-in is unavailable.",
    }
    assert DEMO_EMAIL not in response.text  # nosec B101
    assert _configured_phrase() not in response.text  # nosec B101

    log_output = _demo_log_output(caplog)
    assert "demo session store unavailable" in log_output  # nosec B101
    assert DEMO_EMAIL not in log_output  # nosec B101
    assert _configured_phrase() not in log_output  # nosec B101


def test_session_store_expiry_independence_and_invalidation() -> None:
    """run_id=acb74594ce2448ea90fd6b38e965f213; task_id=TASK-003;
    AC-005 verifies server-time expiry just before and at the boundary,
    independent records, explicit invalidation, and removal on expiry.
    """

    clock = ControlledClock(now=2_000)
    store = SessionStore()

    with (
        patch("api.sessions.time.time", side_effect=clock.time),
        patch(
            "api.sessions.secrets.token_urlsafe",
            side_effect=("first-token", "second-token"),
        ),
    ):
        first = store.create()
        second = store.create()

        assert first.session_id != second.session_id  # nosec B101
        assert store.lookup(first.session_id) is not None  # nosec B101
        assert store.lookup(second.session_id) is not None  # nosec B101

        clock.now = first.expires_at - 1
        assert store.lookup(first.session_id) == first  # nosec B101

        store.invalidate(second.session_id)
        assert store.lookup(second.session_id) is None  # nosec B101
        assert store.lookup(first.session_id) == first  # nosec B101

        clock.now = first.expires_at
        assert store.lookup(first.session_id) is None  # nosec B101
        assert store.lookup(first.session_id) is None  # nosec B101

    assert first.expires_at == first.issued_at + SESSION_TTL_SECONDS  # nosec B101


def test_react_artifacts_avoid_demo_literals_and_persistent_storage() -> None:
    """run_id=acb74594ce2448ea90fd6b38e965f213; task_id=TASK-003;
    AC-005 verifies generated React runtime artifacts omit the backend demo
    credential literals and avoid browser persistent storage APIs.
    """

    runtime_files = [
        *sorted((REPO_ROOT / "frontend" / "src").glob("*.js")),
        *sorted((REPO_ROOT / "frontend" / "src").glob("*.jsx")),
        *sorted((REPO_ROOT / "frontend" / "src" / "components").glob(
            "*.jsx",
        )),
        *sorted((REPO_ROOT / "frontend" / "src" / "pages").glob("*.jsx")),
    ]
    combined_source = "\n".join(
        file_path.read_text(encoding="utf-8")
        for file_path in runtime_files
        if not file_path.name.endswith(".test.js")
        and not file_path.name.endswith(".test.jsx")
    )

    assert DEMO_EMAIL not in combined_source  # nosec B101
    assert _configured_phrase() not in combined_source  # nosec B101
    assert "DEMO_EMAIL" not in combined_source  # nosec B101
    assert "DEMO_PASSWORD" not in combined_source  # nosec B101
    assert "localStorage" not in combined_source  # nosec B101
    assert "sessionStorage" not in combined_source  # nosec B101
    assert "indexedDB" not in combined_source  # nosec B101
