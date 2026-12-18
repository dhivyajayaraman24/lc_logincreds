"""FastAPI entrypoint for the private preview boundary.

The deployed preview must sit behind the host-managed invite-only gateway.
FastAPI intentionally does not add CORS, identity-provider calls, or public
fallback routing. Local dev tools may run on their own origin, while the
browser-facing shared preview is the gated FastAPI origin.
"""

from __future__ import annotations

import logging
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.responses import FileResponse, PlainTextResponse
from pydantic import BaseModel

from api.demo_auth import router as demo_auth_router
from api.demo_home import router as demo_home_router
from api.demo_security import api_error, host_matches
from api.preview_config import PreviewConfigError, get_preview_config
from api.sessions import SessionStore

LOGGER = logging.getLogger(__name__)
BACKEND_ROOT = Path(__file__).resolve().parents[1]
WORKSPACE_ROOT = BACKEND_ROOT.parent
FRONTEND_DIST = WORKSPACE_ROOT / "frontend" / "dist"
FRONTEND_INDEX = FRONTEND_DIST / "index.html"
FRONTEND_ASSETS = FRONTEND_DIST / "assets"


class HealthResponse(BaseModel):
    """Stable health-check response contract."""

    status: str


app = FastAPI(
    title="Private Demo Login API",
    version="0.1.0",
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
)
app.state.demo_sessions = SessionStore()
app.include_router(demo_auth_router)
app.include_router(demo_home_router)


def _requires_no_store(path: str) -> bool:
    return path in {"/login", "/home"} or path.startswith("/api/demo")


def _plain_error(status_code: int, message: str, path: str) -> PlainTextResponse:
    headers = {"Cache-Control": "no-store"} if _requires_no_store(path) else {}
    return PlainTextResponse(
        message,
        status_code=status_code,
        headers=headers,
    )


@app.middleware("http")
async def enforce_preview_host(request: Request, call_next):
    """Require the configured preview Host before route handling."""

    try:
        config = get_preview_config()
    except PreviewConfigError:
        LOGGER.error("preview host config unavailable")
        if request.url.path.startswith("/api/"):
            return api_error(
                status.HTTP_503_SERVICE_UNAVAILABLE,
                "server_unavailable",
                "Preview host is unavailable.",
            )

        return _plain_error(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Preview host is unavailable.",
            request.url.path,
        )

    if not host_matches(request, config.host):
        LOGGER.info("preview host denied")
        if request.url.path.startswith("/api/"):
            return api_error(
                status.HTTP_403_FORBIDDEN,
                "forbidden",
                "Request is not allowed.",
            )

        return _plain_error(
            status.HTTP_403_FORBIDDEN,
            "Request is not allowed.",
            request.url.path,
        )

    return await call_next(request)


@app.middleware("http")
async def add_sensitive_no_store(request: Request, call_next):
    """Prevent browser/proxy storage for login and demo auth responses."""

    response = await call_next(request)
    if _requires_no_store(request.url.path):
        response.headers["Cache-Control"] = "no-store"

    return response


@app.get(
    "/api/health",
    response_model=HealthResponse,
    status_code=status.HTTP_200_OK,
    summary="Health check",
    tags=["system"],
)
async def health() -> HealthResponse:
    """Return the isolated API health contract without state or secrets."""

    return HealthResponse(status="ok")


@app.get("/login", include_in_schema=False)
def serve_login() -> FileResponse:
    """Serve the built React login shell only at the explicit login route."""

    if not FRONTEND_INDEX.is_file():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="React build is not available.",
        )

    return FileResponse(FRONTEND_INDEX)


@app.get("/assets/{asset_path:path}", include_in_schema=False)
def serve_asset(asset_path: str) -> FileResponse:
    """Serve Vite build assets without mounting a root SPA fallback."""

    asset_file = (FRONTEND_ASSETS / asset_path).resolve()

    try:
        asset_file.relative_to(FRONTEND_ASSETS.resolve())
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Asset not found.",
        ) from exc

    if not asset_file.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Asset not found.",
        )

    return FileResponse(asset_file)
