"""Tests for guarded demo home access and app session invalidation."""

from __future__ import annotations

import os
from collections.abc import AsyncIterator, Iterator
from pathlib import Path
from unittest.mock import patch

import httpx
import pytest
import pytest_asyncio

from api.demo_auth import SESSION_COOKIE_NAME
from api.main import app
from api.sessions import SessionStore

RUN_ID = "2f71b41d8b6a42eba581c04467fa1569"
TASK_ID = "TASK-001"
PREVIEW_ORIGIN = "https://preview.example.test"
DEMO_EMAIL = "reviewer.demo@example.test"
DEMO_PASSWORD = "demo passphrase"  # nosec B105 - synthetic test fixture.


def _demo_config() -> dict[str, str]:
    return {
        "PREVIEW_ORIGIN": PREVIEW_ORIGIN,
        "DEMO_EMAIL": DEMO_EMAIL,
        "DEMO_PASSWORD": DEMO_PASSWORD,
    }


@pytest.fixture(autouse=True)
def isolated_demo_config() -> Iterator[None]:
    with patch.dict(os.environ, _demo_config(), clear=False):
        app.state.demo_sessions = SessionStore()
        yield
        app.state.demo_sessions = SessionStore()


@pytest_asyncio.fixture
async def client() -> AsyncIterator[httpx.AsyncClient]:
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(
        transport=transport,
        base_url=PREVIEW_ORIGIN,
        follow_redirects=False,
    ) as async_client:
        yield async_client


def _create_session_cookie() -> str:
    return app.state.demo_sessions.create().session_id


@pytest.mark.asyncio
async def test_home_page_and_api_are_guarded_by_demo_session(
    client: httpx.AsyncClient,
    tmp_path: Path,
) -> None:
    """run_id=2f71b41d8b6a42eba581c04467fa1569; task_id=TASK-001;
    AC-001 verifies a valid session receives the guarded page and fake
    orders, while an unsigned visit redirects /home and gets API 401.
    """

    index_file = tmp_path / "index.html"
    index_file.write_text("<main>demo shell</main>", encoding="utf-8")
    valid_session = _create_session_cookie()

    unsigned_page = await client.get("/home")
    unsigned_api = await client.get("/api/demo/home")
    client.cookies.set(
        SESSION_COOKIE_NAME,
        valid_session,
        domain="preview.example.test",
        path="/",
    )

    with patch("api.demo_home.FRONTEND_INDEX", index_file):
        signed_page = await client.get("/home")
    signed_api = await client.get("/api/demo/home")

    assert unsigned_page.status_code == 303  # nosec B101
    assert unsigned_page.headers["location"] == "/login"  # nosec B101
    assert unsigned_page.headers["cache-control"] == "no-store"  # nosec B101

    assert unsigned_api.status_code == 401  # nosec B101
    assert unsigned_api.headers["cache-control"] == "no-store"  # nosec B101
    assert unsigned_api.json() == {  # nosec B101
        "code": "unauthorized",
        "message": "Demo session is required.",
    }

    assert signed_page.status_code == 200  # nosec B101
    assert signed_page.headers["cache-control"] == "no-store"  # nosec B101
    assert "demo shell" in signed_page.text  # nosec B101

    assert signed_api.status_code == 200  # nosec B101
    assert signed_api.headers["cache-control"] == "no-store"  # nosec B101
    assert signed_api.json() == {  # nosec B101
        "sampleLabel": "Sample data",
        "orders": [
            {
                "order": "DEMO-104",
                "status": "Completed",
                "amountCents": 12800,
            },
            {
                "order": "DEMO-105",
                "status": "Pending",
                "amountCents": 6450,
            },
            {
                "order": "DEMO-106",
                "status": "Completed",
                "amountCents": 9200,
            },
        ],
    }


@pytest.mark.asyncio
async def test_sign_out_clears_only_current_app_cookie_and_is_repeatable(
    client: httpx.AsyncClient,
) -> None:
    """run_id=2f71b41d8b6a42eba581c04467fa1569; task_id=TASK-001;
    AC-002 verifies successful and repeated sign-out return 204, expire only
    demo_session, and leave another browser session valid.
    """

    first_session = app.state.demo_sessions.create()
    second_session = app.state.demo_sessions.create()
    client.cookies.set(
        SESSION_COOKIE_NAME,
        first_session.session_id,
        domain="preview.example.test",
        path="/",
    )
    client.cookies.set(
        "host_session",
        "host-owned-value",
        domain="preview.example.test",
        path="/",
    )

    first_response = await client.request(
        "DELETE",
        "/api/demo/session",
        headers={
            "Content-Type": "application/json",
            "Origin": PREVIEW_ORIGIN,
        },
    )
    repeat_response = await client.request(
        "DELETE",
        "/api/demo/session",
        headers={
            "Content-Type": "application/json",
            "Origin": PREVIEW_ORIGIN,
        },
    )

    cookie_header = first_response.headers["set-cookie"]
    assert first_response.status_code == 204  # nosec B101
    assert first_response.text == ""  # nosec B101
    assert first_response.headers["cache-control"] == "no-store"  # nosec B101
    assert f"{SESSION_COOKIE_NAME}=;" in cookie_header  # nosec B101
    assert "Max-Age=0" in cookie_header  # nosec B101
    assert "Path=/" in cookie_header  # nosec B101
    assert "Secure" in cookie_header  # nosec B101
    assert "HttpOnly" in cookie_header  # nosec B101
    assert "SameSite=Lax" in cookie_header  # nosec B101
    assert "Domain=" not in cookie_header  # nosec B101
    assert "host_session" not in cookie_header  # nosec B101

    assert repeat_response.status_code == 204  # nosec B101
    assert repeat_response.text == ""  # nosec B101
    assert app.state.demo_sessions.lookup(first_session.session_id) is None  # nosec B101
    assert app.state.demo_sessions.lookup(second_session.session_id) is not None  # nosec B101
