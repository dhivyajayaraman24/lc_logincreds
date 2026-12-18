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

Before sharing any review environment, verify and record evidence for the
selected no-cost provider:

- Per-reviewer invitations and reviewer removal are available.
- Deny-by-default access covers every route, including `/login` and
  `/api/health`.
- Private connectivity is used between the gateway and app process.
- TLS is enforced across network hops.
- Provider records, configuration, and logs are encrypted at rest.
- Host logs, app logs, reviewer records, and default retention windows are
  documented.

This checklist is intentionally provider-neutral and is not marked passed by
this scaffold.
