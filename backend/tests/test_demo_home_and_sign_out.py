"""Tests for guarded demo home access and app session invalidation."""

from __future__ import annotations

import os
from collections.abc import AsyncIterator, Iterator
from contextlib import AbstractContextManager
from pathlib import Path
from unittest.mock import patch

import httpx
import pytest
import pytest_asyncio

from api.demo_security import SESSION_COOKIE_NAME
from api.main import app
from api.sessions import SESSION_TTL_SECONDS, SessionStore

RUN_ID = "2f71b41d8b6a42eba581c04467fa1569"
TASK_ID = "TASK-003"
AC_ID = "AC-005"
PREVIEW_ORIGIN = "https://preview.example.test"
DEMO_EMAIL = "reviewer.demo@example.test"
DEMO_PASSWORD = "demo passphrase"  # nosec B105 - synthetic fixture.


class ControlledClock:
    """Mutable clock used to exercise fixed session expiry boundaries."""

    def __init__(self, now: int) -> None:
        self.now = now

    def time(self) -> int:
        """Return the configured clock value."""

        return self.now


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
async def owner_client() -> AsyncIterator[httpx.AsyncClient]:
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(
        transport=transport,
        base_url=PREVIEW_ORIGIN,
        follow_redirects=False,
    ) as async_client:
        yield async_client


@pytest_asyncio.fixture
async def developer_client() -> AsyncIterator[httpx.AsyncClient]:
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(
        transport=transport,
        base_url=PREVIEW_ORIGIN,
        follow_redirects=False,
    ) as async_client:
        yield async_client


async def _sign_in_with_shown_values(client: httpx.AsyncClient) -> None:
    account_response = await client.get("/api/demo/account")
    account = account_response.json()
    sign_in_response = await client.post(
        "/api/demo/session",
        headers={"Origin": PREVIEW_ORIGIN},
        json={
            "email": account["email"],
            "password": account["password"],
        },
    )

    assert account_response.status_code == 200  # nosec B101
    assert sign_in_response.status_code == 204  # nosec B101
    assert SESSION_COOKIE_NAME in sign_in_response.cookies  # nosec B101


async def _delete_session(client: httpx.AsyncClient) -> httpx.Response:
    return await client.request(
        "DELETE",
        "/api/demo/session",
        headers={
            "Content-Type": "application/json",
            "Origin": PREVIEW_ORIGIN,
        },
    )


def _patch_built_home(index_file: Path) -> AbstractContextManager[object]:
    return patch("api.demo_home.FRONTEND_INDEX", index_file)


@pytest.mark.asyncio
async def test_guarded_home_denies_unsigned_and_stale_sessions(
    owner_client: httpx.AsyncClient,
    tmp_path: Path,
) -> None:
    """run_id=2f71b41d8b6a42eba581c04467fa1569; task_id=TASK-003;
    AC-005 verifies FastAPI-served built /home and /api/demo/home deny
    unsigned, signed-out, and stale cookies while preserving no-store.
    """

    built_index = tmp_path / "index.html"
    built_index.write_text(
        "<main data-testid='home'>BuildIQ sample orders</main>",
        encoding="utf-8",
    )

    unsigned_page = await owner_client.get("/home")
    unsigned_api = await owner_client.get("/api/demo/home")

    await _sign_in_with_shown_values(owner_client)
    with _patch_built_home(built_index):
        signed_page = await owner_client.get("/home")
    signed_api = await owner_client.get("/api/demo/home")

    sign_out_response = await _delete_session(owner_client)
    repeat_sign_out_response = await _delete_session(owner_client)
    with _patch_built_home(built_index):
        signed_out_page = await owner_client.get("/home")
    signed_out_api = await owner_client.get("/api/demo/home")

    owner_client.cookies.set(
        SESSION_COOKIE_NAME,
        "stale-session-id",
        domain="preview.example.test",
        path="/",
    )
    with _patch_built_home(built_index):
        stale_page = await owner_client.get("/home")
    stale_api = await owner_client.get("/api/demo/home")

    for response in (unsigned_page, signed_out_page, stale_page):
        assert response.status_code == 303  # nosec B101
        assert response.headers["location"] == "/login"  # nosec B101
        assert response.headers["cache-control"] == "no-store"  # nosec B101
        assert "BuildIQ sample orders" not in response.text  # nosec B101

    for response in (unsigned_api, signed_out_api, stale_api):
        assert response.status_code == 401  # nosec B101
        assert response.headers["cache-control"] == "no-store"  # nosec B101
        assert response.json() == {  # nosec B101
            "code": "unauthorized",
            "message": "Demo session is required.",
        }
        assert "BuildIQ sample orders" not in response.text  # nosec B101

    assert signed_page.status_code == 200  # nosec B101
    assert signed_page.headers["cache-control"] == "no-store"  # nosec B101
    assert "BuildIQ sample orders" in signed_page.text  # nosec B101

    assert signed_api.status_code == 200  # nosec B101
    assert signed_api.headers["cache-control"] == "no-store"  # nosec B101
    assert signed_api.json()["sampleLabel"] == "Sample data"  # nosec B101

    cookie_header = sign_out_response.headers["set-cookie"]
    assert sign_out_response.status_code == 204  # nosec B101
    assert sign_out_response.text == ""  # nosec B101
    assert sign_out_response.headers["cache-control"] == "no-store"  # nosec B101
    assert f"{SESSION_COOKIE_NAME}=;" in cookie_header  # nosec B101
    assert "Max-Age=0" in cookie_header  # nosec B101
    assert "Path=/" in cookie_header  # nosec B101
    assert "Secure" in cookie_header  # nosec B101
    assert "HttpOnly" in cookie_header  # nosec B101
    assert "SameSite=Lax" in cookie_header  # nosec B101
    assert "Domain=" not in cookie_header  # nosec B101
    assert repeat_sign_out_response.status_code == 204  # nosec B101
    assert repeat_sign_out_response.text == ""  # nosec B101


@pytest.mark.asyncio
async def test_forbidden_and_safe_unavailable_contracts(
    owner_client: httpx.AsyncClient,
    tmp_path: Path,
) -> None:
    """run_id=2f71b41d8b6a42eba581c04467fa1569; task_id=TASK-003;
    AC-005 verifies guarded page and API contracts include 403 host/origin
    denial plus sanitized no-store 5xx responses when sessions are unavailable.
    """

    built_index = tmp_path / "index.html"
    built_index.write_text(
        "<main data-testid='home'>Forbidden contract home</main>",
        encoding="utf-8",
    )

    wrong_host_api = await owner_client.get(
        "/api/demo/home",
        headers={"Host": "wrong.example.test"},
    )
    wrong_host_page = await owner_client.get(
        "/home",
        headers={"Host": "wrong.example.test"},
    )
    wrong_origin_sign_out = await owner_client.request(
        "DELETE",
        "/api/demo/session",
        headers={
            "Content-Type": "application/json",
            "Origin": "https://wrong.example.test",
        },
    )

    await _sign_in_with_shown_values(owner_client)
    app.state.demo_sessions = object()

    with _patch_built_home(built_index):
        unavailable_page = await owner_client.get("/home")
    unavailable_api = await owner_client.get("/api/demo/home")

    for response in (wrong_host_api, wrong_origin_sign_out):
        assert response.status_code == 403  # nosec B101
        assert response.headers["cache-control"] == "no-store"  # nosec B101
        assert response.json() == {  # nosec B101
            "code": "forbidden",
            "message": "Request is not allowed.",
        }
        assert DEMO_EMAIL not in response.text  # nosec B101
        assert DEMO_PASSWORD not in response.text  # nosec B101

    assert wrong_host_page.status_code == 403  # nosec B101
    assert wrong_host_page.headers["cache-control"] == "no-store"  # nosec B101
    assert "Request is not allowed." in wrong_host_page.text  # nosec B101
    assert "Forbidden contract home" not in wrong_host_page.text  # nosec B101

    assert unavailable_api.status_code == 503  # nosec B101
    assert unavailable_api.headers["cache-control"] == "no-store"  # nosec B101
    assert unavailable_api.json() == {  # nosec B101
        "code": "server_unavailable",
        "message": "Demo home is unavailable.",
    }
    assert DEMO_EMAIL not in unavailable_api.text  # nosec B101
    assert DEMO_PASSWORD not in unavailable_api.text  # nosec B101

    assert unavailable_page.status_code == 503  # nosec B101
    assert unavailable_page.headers["cache-control"] == "no-store"  # nosec B101
    assert "Demo home is unavailable." in unavailable_page.text  # nosec B101
    assert "Forbidden contract home" not in unavailable_page.text  # nosec B101


@pytest.mark.asyncio
async def test_independent_profiles_keep_sessions_after_one_signs_out(
    owner_client: httpx.AsyncClient,
    developer_client: httpx.AsyncClient,
    tmp_path: Path,
) -> None:
    """run_id=2f71b41d8b6a42eba581c04467fa1569; task_id=TASK-003;
    AC-005 verifies two invited profiles sign in with shown values, then one
    sign-out does not clear host access or interrupt the other app session.
    """

    built_index = tmp_path / "index.html"
    built_index.write_text(
        "<main data-testid='home'>Independent profile home</main>",
        encoding="utf-8",
    )
    owner_client.cookies.set(
        "host_session",
        "owner-host-session",
        domain="preview.example.test",
        path="/",
    )
    developer_client.cookies.set(
        "host_session",
        "developer-host-session",
        domain="preview.example.test",
        path="/",
    )

    await _sign_in_with_shown_values(owner_client)
    await _sign_in_with_shown_values(developer_client)

    owner_cookie = owner_client.cookies.get(SESSION_COOKIE_NAME)
    developer_cookie = developer_client.cookies.get(SESSION_COOKIE_NAME)
    assert owner_cookie is not None  # nosec B101
    assert developer_cookie is not None  # nosec B101
    assert owner_cookie != developer_cookie  # nosec B101

    owner_sign_out = await _delete_session(owner_client)
    with _patch_built_home(built_index):
        owner_page = await owner_client.get("/home")
        developer_page = await developer_client.get("/home")
    owner_api = await owner_client.get("/api/demo/home")
    developer_api = await developer_client.get("/api/demo/home")

    assert owner_sign_out.status_code == 204  # nosec B101
    assert "host_session" not in owner_sign_out.headers["set-cookie"]  # nosec B101
    assert owner_client.cookies.get("host_session") == "owner-host-session"  # nosec B101
    assert developer_client.cookies.get(  # nosec B101
        "host_session",
    ) == "developer-host-session"

    assert owner_page.status_code == 303  # nosec B101
    assert owner_page.headers["location"] == "/login"  # nosec B101
    assert owner_api.status_code == 401  # nosec B101
    assert "Independent profile home" not in owner_page.text  # nosec B101

    assert developer_page.status_code == 200  # nosec B101
    assert "Independent profile home" in developer_page.text  # nosec B101
    assert developer_api.status_code == 200  # nosec B101
    assert developer_api.json()["orders"]  # nosec B101


@pytest.mark.asyncio
async def test_fixed_one_hour_expiry_boundary_after_activity(
    owner_client: httpx.AsyncClient,
    tmp_path: Path,
) -> None:
    """run_id=2f71b41d8b6a42eba581c04467fa1569; task_id=TASK-003;
    AC-005 verifies activity just before the fixed one-hour session expiry
    remains valid, then /home and /api/demo/home deny at the boundary.
    """

    clock = ControlledClock(now=10_000)
    built_index = tmp_path / "index.html"
    built_index.write_text(
        "<main data-testid='home'>Expiry boundary home</main>",
        encoding="utf-8",
    )

    with patch("api.sessions.time.time", side_effect=clock.time):
        await _sign_in_with_shown_values(owner_client)

        clock.now = 10_000 + SESSION_TTL_SECONDS - 1
        with _patch_built_home(built_index):
            just_before_page = await owner_client.get("/home")
        just_before_api = await owner_client.get("/api/demo/home")

        clock.now = 10_000 + SESSION_TTL_SECONDS
        with _patch_built_home(built_index):
            expired_page = await owner_client.get("/home")
        expired_api = await owner_client.get("/api/demo/home")

    assert just_before_page.status_code == 200  # nosec B101
    assert just_before_page.headers["cache-control"] == "no-store"  # nosec B101
    assert "Expiry boundary home" in just_before_page.text  # nosec B101
    assert just_before_api.status_code == 200  # nosec B101
    assert just_before_api.headers["cache-control"] == "no-store"  # nosec B101
    assert just_before_api.json()["orders"]  # nosec B101

    assert expired_page.status_code == 303  # nosec B101
    assert expired_page.headers["location"] == "/login"  # nosec B101
    assert expired_page.headers["cache-control"] == "no-store"  # nosec B101
    assert "Expiry boundary home" not in expired_page.text  # nosec B101
    assert expired_api.status_code == 401  # nosec B101
    assert expired_api.headers["cache-control"] == "no-store"  # nosec B101
    assert expired_api.json() == {  # nosec B101
        "code": "unauthorized",
        "message": "Demo session is required.",
    }


@pytest.mark.asyncio
async def test_restart_rejects_old_sessions_and_allows_fresh_sign_in(
    owner_client: httpx.AsyncClient,
    developer_client: httpx.AsyncClient,
    tmp_path: Path,
) -> None:
    """run_id=2f71b41d8b6a42eba581c04467fa1569; task_id=TASK-003;
    AC-005 verifies process restart invalidates old app sessions for both
    profiles while fresh sign-ins on the preview origin work afterward.
    """

    built_index = tmp_path / "index.html"
    built_index.write_text(
        "<main data-testid='home'>Fresh session home</main>",
        encoding="utf-8",
    )

    await _sign_in_with_shown_values(owner_client)
    await _sign_in_with_shown_values(developer_client)
    old_owner_cookie = owner_client.cookies.get(SESSION_COOKIE_NAME)
    old_developer_cookie = developer_client.cookies.get(SESSION_COOKIE_NAME)

    app.state.demo_sessions = SessionStore()

    with _patch_built_home(built_index):
        owner_old_page = await owner_client.get("/home")
        developer_old_page = await developer_client.get("/home")
    owner_old_api = await owner_client.get("/api/demo/home")
    developer_old_api = await developer_client.get("/api/demo/home")

    assert old_owner_cookie is not None  # nosec B101
    assert old_developer_cookie is not None  # nosec B101
    assert owner_old_page.status_code == 303  # nosec B101
    assert developer_old_page.status_code == 303  # nosec B101
    assert owner_old_api.status_code == 401  # nosec B101
    assert developer_old_api.status_code == 401  # nosec B101
    assert "Fresh session home" not in owner_old_page.text  # nosec B101
    assert "Fresh session home" not in developer_old_page.text  # nosec B101

    await _sign_in_with_shown_values(owner_client)
    await _sign_in_with_shown_values(developer_client)

    assert owner_client.cookies.get(  # nosec B101
        SESSION_COOKIE_NAME,
    ) != old_owner_cookie
    assert developer_client.cookies.get(  # nosec B101
        SESSION_COOKIE_NAME,
    ) != old_developer_cookie

    with _patch_built_home(built_index):
        owner_fresh_page = await owner_client.get("/home")
        developer_fresh_page = await developer_client.get("/home")
    owner_fresh_api = await owner_client.get("/api/demo/home")
    developer_fresh_api = await developer_client.get("/api/demo/home")

    assert owner_fresh_page.status_code == 200  # nosec B101
    assert developer_fresh_page.status_code == 200  # nosec B101
    assert owner_fresh_api.status_code == 200  # nosec B101
    assert developer_fresh_api.status_code == 200  # nosec B101
