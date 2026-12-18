# logintest4withcreds

Private preview scaffold for a React login shell and isolated FastAPI health
process. This repository is intended to run behind a host-managed,
deny-by-default gateway. The app does not implement reviewer identity, browser
SDKs, provider calls, identity headers, or CORS access.

## Prerequisites

- Python 3.11 or newer.
- Node.js 20.19 or newer, matching the Vite 7 engine requirement.
- npm 10 or newer.

## Local Development

Install dependencies:

```sh
cd backend
pip install -r requirements.txt
cd ../frontend
npm install
```

Run the isolated backend process on loopback:

```sh
cd backend
python -m uvicorn api.main:app --host 127.0.0.1 --port 8000
```

Run the React development server on loopback:

```sh
cd frontend
npm run dev
```

The Vite development server proxies relative `/api` requests to the FastAPI
process, so the browser-facing development origin serves `/login` and
`/api/health` without enabling CORS. Set `VITE_API_PROXY_TARGET` before
starting Vite only when the backend loopback address or port changes.

## Build And Shared Preview

Build the React UI:

```sh
cd frontend
npm run build
```

Run the frontend dependency/CVE check:

```sh
cd frontend
npm run audit
```

Start the FastAPI process for the shared preview:

```sh
cd backend
python -m uvicorn api.main:app --host 127.0.0.1 --port 8000
```

In shared mode, FastAPI serves the built UI at `/login` and keeps
`/api/health` available for the BuildIQ health check. Public ingress must be
provided only by the verified host-managed gateway; do not share local tooling
origins or expose this scaffold directly.

## BuildIQ Process Manifest

`buildiq.preview.json` declares the two preview processes:

- FastAPI from `backend`, entrypoint `api.main:app`, health path `/api/health`.
- React from `frontend`, using the npm scripts in `frontend/package.json`.

Keep these paths and scripts stable for later BuildIQ features.

## Provider Verification Checklist

Before sharing any private review environment, verify and record evidence for
the selected no-cost provider and the deployed preview:

- The host is suitable for a no-cost private preview and remains a verified
  release blocker until OQ-001 / ARC-OQ-001 evidence exists.
- Signed-out visitors and uninvited visitors are denied for pages, assets, and
  every API route, including `/login`, `/home`, `/assets/*`, `/api/health`, and
  `/api/demo/*`.
- Invited owner and developer journeys are verified separately on the shared
  FastAPI preview origin using the shown demo values, with independent app
  sessions and successful sign-out/retry behavior.
- Removing an invited reviewer denies that reviewer without affecting other
  invited users.
- There is no public backend, alternate ingress, browser provider SDK, external
  provider API call, production auth connection, production data connection, or
  CORS-based bypass.
- TLS is enforced for the host gateway and any hop to the app process.
- Host logs and app logs are separate. Host identities appear only in host
  diagnostic records, and review is on demand using host-default retention.
- Provider log access, default retention, redaction, and encryption-at-rest
  capabilities are documented.
- Build artifacts and source bundles exclude demo credential literals. The
  browser does not persist the app session token or home content in local
  storage, session storage, IndexedDB, or a readable cookie.
- BuildIQ build/lint checks, unit coverage, security checks, and the guarded
  page/API integration evidence are current.

This checklist is intentionally provider-neutral and is not provider automation.
Do not share the preview until this evidence exists. Repeat the relevant checks
after any host access policy, demo session, sign-in flow, or home view change.
