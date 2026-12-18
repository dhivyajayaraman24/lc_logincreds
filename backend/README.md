# Backend Preview Boundary

Run the ASGI app from `backend` with `uvicorn api.main:app`. The isolated
health endpoint is `GET /api/health` and does not depend on settings, secrets,
session state, or the React build.

In the shared deployment, a host-managed invite-only gateway must sit in front
of every route, including `/api/health`, `/login`, and `/assets/...`. The local
React dev server is only developer tooling; reviewers use the gated FastAPI
origin after `frontend/dist` exists.

Before sharing a no-cost preview provider, verify evidence for per-reviewer
invitations and removals, deny-by-default route coverage, private connectivity,
TLS across network hops, encryption at rest for provider records and logs, host
and app logging, and default retention for logs and reviewer records.
