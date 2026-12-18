"""FastAPI entrypoint for the private preview boundary.

The deployed preview must sit behind the host-managed invite-only gateway.
FastAPI intentionally does not add CORS, identity-provider calls, or public
fallback routing. Local dev tools may run on their own origin, while the
browser-facing shared preview is the gated FastAPI origin.
"""

from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI, HTTPException, status
from fastapi.responses import FileResponse
from pydantic import BaseModel

from api.demo_auth import router as demo_auth_router
from api.sessions import SessionStore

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


@app.middleware("http")
async def add_sensitive_no_store(request, call_next):
    """Prevent browser/proxy storage for login and demo auth responses."""

    response = await call_next(request)
    if request.url.path == "/login" or request.url.path.startswith(
        "/api/demo",
    ):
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
