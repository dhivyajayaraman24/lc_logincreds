# Architecture Requirements Document (ARD)

## Document Metadata

- **Product/Application:** Private Demo Login
- **Version:** 1.0

---

## 1. Architecture Summary

Serve React pages and FastAPI endpoints from one private HTTPS origin. The preview host checks reviewer invitations before forwarding any request; FastAPI has no publicly reachable endpoint. Inside that boundary, FastAPI validates one shared demo account and creates a separate, one-hour session for each successful sign-in. React fetches the displayed demo credentials at runtime rather than bundling them. One protected `/home` route serves a clearly labeled sample-data placeholder until the main screen replaces it. The preview remains separate from production and is not shared until the developer verifies a suitable no-cost host.

## 2. Architecture Drivers

- PRD-FR-001 — Display the exact **Demo only** credentials and autofill both fields without submitting.
- PRD-FR-002 — Accept the shared account; show a short error and allow an in-place retry after incorrect credentials.
- PRD-FR-003 — Require a demo app session to open home, and use fake data whether home is the main screen or the placeholder.
- PRD-FR-004 — Invalidate the app session on sign-out without ending the host session.
- PRD-NFR-001 — Keep pages, credentials, and app content behind invite-only host access and out of production.
- CON-001 — Do not add a paid service for the first preview.
- CON-002 — No fixed deadline; share the preview once the sign-in and privacy checks pass.
- CON-003 — Limit access to invited reviewers, use fake data, and do not expose the demo in production.

## 3. Architecture Principles

1. Use the preview host as the privacy boundary; the displayed demo password is not a privacy control.
2. Enforce app session checks on the server. React controls presentation, not access.
3. Reuse established repository and platform patterns where appropriate.
4. Keep presentation, orchestration, domain, integration, and persistence concerns separated.

## 4. System Context

### 4.1 Actors

- **Business owner** — Approves the reviewer list and independently validates the shared flow.
- **Developer** — Verifies and configures the host, manages invitations and removals from the approved list, and validates and troubleshoots the preview.
- **Invited internal reviewer** — Signs in to the host, uses the displayed account to enter the app, and can sign out of the app without losing host access.
- **Signed-out or uninvited visitor** — Cannot obtain application responses containing pages, assets, credentials, or home data.

### 4.2 External Systems

| ID | System | Purpose | Interface | Owner |
|---|---|---|---|---|
| EXT-001 | Invite-only preview host and trusted gateway; provider TBD | Authenticate reviewers, enforce the invite list, provide the private HTTPS origin and access logs, and forward only authorized traffic | Browser HTTPS sign-in and HTTPS reverse proxy to the private app origin | Developer for configuration and access; provider responsibility TBD under ARC-OQ-001 |

## 5. Technology Stack

| Layer | Technology | Version/Constraint | Rationale |
|---|---|---|---|
| Frontend | React | Use the repository-supported React stack | Standard frontend technology stack for generated applications. |
| Backend | FastAPI | Use the repository-supported FastAPI stack | Standard backend API technology stack for generated applications. |
| Data | FastAPI process memory and preview-only configuration | One FastAPI process; no database or persistent session store | Allows server-side invalidation without a separate service. Restarts end app sessions. |
| Hosting | Invite-only preview host; provider TBD under ARC-OQ-001 | One private reviewer-facing HTTPS origin, no public backend, and no additional cost | Keeps both application layers behind one invitation gate and avoids cross-origin session handling. |

## 6. Logical Architecture

### 6.1 Components

#### COMP-001 — React Login and Home UI

- **Responsibility:** Display labeled credentials, autofill without submitting, handle sign-in errors and retries, and render the protected home and sign-out control.
- **Inputs:** Reviewer actions and same-origin API responses.
- **Outputs:** Sign-in and sign-out requests, page navigation, and rendered UI.
- **Dependencies:** COMP-002, COMP-004, EXT-001.
- **Repository Area:** TBD (ARC-OQ-002).

#### COMP-002 — FastAPI Preview Routing and Demo Authentication

- **Responsibility:** Serve the React build behind the gateway; expose the runtime demo account and authentication endpoints; protect home routes and home data with server-side session checks.
- **Inputs:** Trusted gateway traffic, credentials, app session cookie, and preview-only configuration.
- **Outputs:** Page or API responses, session cookie changes, and sanitized app events.
- **Dependencies:** EXT-001, COMP-003, COMP-004.
- **Repository Area:** TBD (ARC-OQ-002).

#### COMP-003 — In-Memory Session Store

- **Responsibility:** Create independent opaque sessions, enforce fixed expiry, and remove sessions on sign-out or expiry.
- **Inputs:** Create, lookup, and invalidate operations from COMP-002.
- **Outputs:** Session identifier on creation and validity decisions on lookup.
- **Dependencies:** FastAPI process memory, server-side time, and secure randomness.
- **Repository Area:** TBD (ARC-OQ-002).

#### COMP-004 — App Home and Sample Data

- **Responsibility:** Supply the current home view and its fake data. Use the labeled placeholder until the main screen replaces it.
- **Inputs:** Authorized home requests via COMP-002 and preview-only sample content.
- **Outputs:** The home view and its sample-data payload; no production reads or writes.
- **Dependencies:** COMP-002 for access enforcement.
- **Repository Area:** TBD (ARC-OQ-002).

### 6.2 Data Flow

1. The browser opens the preview. EXT-001 requires host sign-in and checks the invite list before forwarding any page, asset, or API request.
2. FastAPI serves `/login`. React fetches the **Demo only** account from ARD-API-001. Reviewers can copy the values manually or use the autofill button; neither action signs them in.
3. React posts the form to ARD-API-002. FastAPI checks the preview-configured values. On failure, React shows a short error and allows retry without reloading. On success, FastAPI creates an independent session and sets the app cookie; React opens `/home`.
4. FastAPI checks the app session before serving `/home` and before returning home data through ARD-API-003. A host-authenticated browser without an app session is redirected to `/login` on page navigation and receives an unauthorized response from the API.
5. React posts to ARD-API-004. FastAPI deletes the session and clears the app cookie. React clears home state and returns to `/login`; the host session stays active.

## 7. Architecture Decisions

### ARD-DEC-001 — One Private Origin and Trusted Gateway

- **Status:** Accepted
- **Related Requirements:** PRD-FR-001, PRD-FR-003, PRD-NFR-001

**Decision**

Use a single invite-only origin for React and FastAPI. Enforce invitations at the host; allow only the trusted gateway to reach the deployed app. FastAPI does not verify a separate signed host identity assertion. The developer manages the host invite list using the owner's approved list.

**Rationale**

One origin protects both layers with the same host policy and avoids cross-origin configuration for the app session.

**Consequences**

- The host is the system of record for reviewer access. Network isolation and full gateway route coverage must be verified before sharing.

**Alternatives Considered**

- Separate private frontend and API origins would add a second access configuration and cross-origin session handling. A signed identity assertion would add a host-specific integration and was not selected.

### ARD-DEC-002 — Independent, Fixed-Lifetime App Sessions

- **Status:** Accepted
- **Related Requirements:** PRD-FR-002, PRD-FR-003, PRD-FR-004

**Decision**

Use an opaque cookie backed by a single FastAPI process's in-memory store. Each sign-in creates a distinct session. Server-side expiry is one hour from sign-in and does not slide with activity. Sign-out deletes only the current session; restart clears all app sessions.

**Rationale**

This supports independent reviewers and immediate server-side sign-out without a persistent store.

**Consequences**

- Multi-worker or multi-instance deployment is incompatible with this session model. Reviewers sign back in to the app after expiry or restart.

**Alternatives Considered**

- A shared persistent store adds a dependency. An inactivity timer or no timer does not provide the agreed fixed expiry.

### ARD-DEC-003 — Runtime Delivery of the Shared Demo Account

- **Status:** Accepted
- **Related Requirements:** PRD-FR-001, PRD-FR-002, PRD-NFR-001

**Decision**

Configure `xyz@gmail.com` and `xyz` in the preview backend; return the same values through a host-protected runtime endpoint for display and autofill. Do not include them in the React build. Autofill only changes form values.

**Rationale**

The reviewer needs no credential handoff, and the displayed values and validation use one source.

**Consequences**

- All invited reviewers can see the shared credentials by design. A successful app sign-in is not proof of an individual reviewer's identity.

**Alternatives Considered**

- Bundling the credentials in React would couple values to the artifact and increase the chance of accidental redistribution.

### ARD-DEC-004 — Stable Protected Home Route

- **Status:** Accepted
- **Related Requirements:** PRD-FR-003, PRD-FR-004

**Decision**

Keep `/home` as the sole post-login destination. Serve the labeled placeholder when the main screen is not ready; replace the view, not the route or its access guard, when the main screen is ready.

**Rationale**

Both reviewers can test the same flow before the rest of the app exists.

**Consequences**

- Replacement views and their data remain preview-only and protected. The first demo does not require building additional app features.

**Alternatives Considered**

- A deployment setting that switches destinations would add routing configuration the first demo does not need.

### ARD-DEC-005 — On-Demand Preview Diagnostics

- **Status:** Accepted
- **Related Requirements:** PRD-FR-002, PRD-FR-004, PRD-NFR-001

**Decision**

Use host access logs and sanitized app logs for sign-in outcomes, sign-outs, and server errors. Use the host's default log retention and review logs on demand without a separate monitoring service.

**Rationale**

The two log sources let the developer distinguish host access issues from app sign-in issues without adding services.

**Consequences**

- Investigation is manual and limited to the host's retained logs. App logs are not a per-person audit trail.

**Alternatives Considered**

- Host-only logging would omit app outcomes. Custom retention and built-in alerting were not selected for the first preview.

## 8. API and Integration Architecture

The following are proposed same-origin REST contracts for the first preview. All routes require host access, use `Cache-Control: no-store` for credential, session, and home responses, and expose no cross-origin API access. The host handles failed gateway authentication before FastAPI receives the request. For app-generated errors, use a small JSON error code and safe message; never echo request values or internal details. Mutating requests require JSON and a valid same-origin `Origin`; reject absent or mismatched origins using the configured preview origin.

### ARD-API-001 — Read Demo Account

- **Type:** REST
- **Operation/Topic:** `GET /api/demo/account`
- **Provider:** COMP-002
- **Consumers:** COMP-001
- **Authentication:** Invite-only host session; no app session required.
- **Versioning:** Unversioned, internal to the preview.

**Request/Input Contract**

No request body.

**Response/Output Contract**

`200` with JSON string fields `label`, `email`, and `password`: `Demo only`, `xyz@gmail.com`, and `xyz` in the preview.

**Error Handling**

Safe `5xx` for configuration or server failure. The UI shows a credential-loading error and allows retry. Read-only and idempotent.

### ARD-API-002 — Sign In to App

- **Type:** REST
- **Operation/Topic:** `POST /api/demo/session`
- **Provider:** COMP-002
- **Consumers:** COMP-001
- **Authentication:** Invite-only host session, followed by app credential validation.
- **Versioning:** Unversioned, internal to the preview.

**Request/Input Contract**

JSON with string fields `email` and `password`.

**Response/Output Contract**

`204` and `Set-Cookie` with the opaque app session identifier. React opens `/home` only after success.

**Error Handling**

Return `401` for incorrect credentials, `422` for a malformed input schema, `403` for a failed origin check, and a safe `5xx` for server failure. Do not echo submitted fields, including in validation errors. Keep the form available for explicit retry. A successful call creates a new session, so do not automatically replay it.

### ARD-API-003 — Read Protected Home Data

- **Type:** REST
- **Operation/Topic:** `GET /api/demo/home`
- **Provider:** COMP-002, using COMP-004
- **Consumers:** COMP-001
- **Authentication:** Invite-only host session and a valid app session cookie.
- **Versioning:** Unversioned, internal to the preview; keep the React consumer and provider in sync when the main view replaces the placeholder.

**Request/Input Contract**

No request body. The browser sends the app session cookie.

**Response/Output Contract**

`200` with the active view's home data. The placeholder payload includes a visible sample-data label and fake sample content. The main view consumes fake preview data only.

**Error Handling**

Return `401` if the app session is missing, expired, or invalid; React clears home state and returns to `/login`. Return a safe `5xx` for server failures. Read-only and idempotent. Direct navigation to `/home` is independently checked before FastAPI serves the page.

### ARD-API-004 — Sign Out of App

- **Type:** REST
- **Operation/Topic:** `DELETE /api/demo/session`
- **Provider:** COMP-002
- **Consumers:** COMP-001
- **Authentication:** Invite-only host session; any presented app session identifies the session to invalidate.
- **Versioning:** Unversioned, internal to the preview.

**Request/Input Contract**

No body; the browser sends the app session cookie if present.

**Response/Output Contract**

`204` after deletion of any matching server-side session and expiration of the app cookie. Do not change the host session or cookie.

**Error Handling**

A missing or expired app session still returns `204` and clears the app cookie; repeated sign-outs are idempotent. Return `403` for a failed origin check or a safe `5xx` on server failure. The UI offers retry on failure and does not claim sign-out succeeded.

## 9. Data Architecture

### DATA-001 — Shared Demo Account

- **Purpose:** Provide the display, autofill, and validation values for the one shared account.
- **System of Record:** Preview-only FastAPI configuration.
- **Classification:** Internal; synthetic values visible to invited reviewers. They are not host or production secrets.
- **Retention:** For the life of the preview configuration; no persistent credential storage in the browser.
- **Key Relationships:** One demo account can create multiple independent DATA-002 sessions. DATA-001 does not identify a reviewer.

### DATA-002 — App Session

- **Purpose:** Track app sign-in independently of host sign-in.
- **System of Record:** COMP-003 process memory.
- **Classification:** Restricted; session identifiers are bearer credentials.
- **Retention:** Valid for one hour from sign-in at most. Sign-out or restart ends validity early; expired records are removed from memory.
- **Key Relationships:** Each record belongs to a successful demo sign-in and corresponds to one browser app cookie. It is not linked to a host user record.

### DATA-003 — Preview Home Content

- **Purpose:** Render the placeholder or main app screen using fake data only.
- **System of Record:** Preview sample content supplied by COMP-004.
- **Classification:** Internal; synthetic, with no real customer or production records.
- **Retention:** For the life of the preview sample content.
- **Key Relationships:** Read access is conditional on both host authorization and a valid DATA-002 session.

### DATA-004 — Reviewer Access List

- **Purpose:** Authorize the owner, developer, and approved internal reviewers.
- **System of Record:** EXT-001, administered by the developer.
- **Classification:** Confidential; may contain reviewer identities.
- **Retention:** Remove reviewer access when approval is withdrawn or the preview ends. Host-side record retention is TBD under ARC-OQ-001.
- **Key Relationships:** Host access is checked independently of DATA-001 and DATA-002. The app does not store a copy of this list.

### DATA-005 — Preview Diagnostic Logs

- **Purpose:** Diagnose host access, app authentication outcomes, sign-out, and server failures.
- **System of Record:** EXT-001 logging facilities and sanitized FastAPI log output managed by the preview host.
- **Classification:** Confidential; host logs may contain reviewer metadata.
- **Retention:** Host defaults; actual retention depends on the provider selected under ARC-OQ-001.
- **Key Relationships:** Host events may reference DATA-004 identities. App events do not contain DATA-001 values or DATA-002 identifiers.

### Data Migration

- **Required:** No.
- **Approach:** Not applicable. Do not import existing accounts or production data.

## 10. Security Architecture

### ARD-SEC-001 — Host Gate and Non-Production Isolation

- **Related Requirements:** PRD-NFR-001, PRD-FR-001, PRD-FR-003

The implementation must:

- Enforce host invitations for pages, assets, and all API requests. Limit origin network access to the trusted gateway in the shared deployment.
- Deploy demo routes and configuration only to the non-production preview. Keep preview data and access independent of production.

The implementation must not:

- Expose a public backend, alternate application entry point, or production path that accepts the demo account.
- Use a client-supplied header, the presence of an app cookie, or the shared password as evidence of passing the host gate.

### ARD-SEC-002 — Server-Side App Session and Safe Sign-Out

- **Related Requirements:** PRD-FR-002, PRD-FR-003, PRD-FR-004, PRD-NFR-001

The implementation must:

- Check the app session before serving `/home` or its data. Use a secure random opaque identifier in a host-only `Secure`, `HttpOnly`, `SameSite=Lax` cookie; enforce expiry and deletion server-side.
- Check the origin on sign-in and sign-out. Add `Cache-Control: no-store` to protected home and sensitive demo responses and clear client home state on sign-out or session rejection.

The implementation must not:

- Store the app session token in JavaScript storage, trust a client-side signed-in flag, or end the preview host session during app sign-out.

### ARD-SEC-003 — Credential and Log Handling

- **Related Requirements:** PRD-FR-001, PRD-FR-002, PRD-NFR-001

The implementation must:

- Return demo credentials only through the host-protected account endpoint. Hold them only as needed for display and form use in React.
- Keep host access logs and sanitized app events available to the developer for troubleshooting.

The implementation must not:

- Include demo credentials in frontend artifacts or expose them through URLs, logs, telemetry, or error details. Do not record passwords, tokens, cookies, request or response bodies from credential endpoints, or submitted emails.

### Security Controls

- **Authentication:** Invite-only host sign-in first; FastAPI validates the synthetic app credentials and issues an independent app session second.
- **Authorization:** The host checks reviewer invitations for all traffic; FastAPI checks the session on both the home page and its API. The demo has no app-level roles.
- **Secrets Management:** Keep host secrets in the host's managed configuration. Keep displayable demo values in preview-only backend configuration, separate from real secrets, with no production equivalents or fallback.
- **Encryption:** Use HTTPS from the browser to the host and TLS on gateway-to-app network hops. App sessions have no at-rest store. Use provider encryption at rest for persistent host configuration, reviewer identity data, and logs; verify capability under ARC-OQ-001.
- **Audit Logging:** Use host access logs as the reviewer access record and sanitized app logs as evidence of app outcomes; do not infer individual identity from shared app credentials.
- **Dependency/CVE Scanning:** Enforced by BuildIQ's build checks
- **SBOM:** Not in scope for now

## 11. Reliability, Performance, and Scalability

### ARD-OPS-001 — Independent Concurrent Reviewer Sessions

- **Target:** The owner and developer can sign in and use home simultaneously in separate browser sessions. Signing one out does not interrupt the other. No formal latency target applies.
- **Validation Method:** Use two independent, invited browser profiles at the same time. Sign in to both with the shared account, verify each reaches home, sign out in one, and verify that browser loses home access while the other retains it.

### ARD-OPS-002 — Fixed Expiry and Restart Recovery

- **Target:** Sessions are rejected at one hour from sign-in even after intervening activity. Restart invalidates every existing app session; reviewers with valid host access can sign back in.
- **Validation Method:** Use a controlled clock to check validity immediately before expiry and rejection at expiry; confirm that home access did not extend the deadline. Restart the single process during a preview smoke test, then check rejection of previous sessions and successful fresh sign-in.

### ARD-OPS-003 — Invite-Only Coverage

- **Target:** Neither signed-out nor signed-in uninvited visitors can obtain the preview page, assets, credentials, or home data. The deployed backend has no public path around the gateway.
- **Validation Method:** Check page, asset, and API URLs with signed-out, uninvited, and invited browser profiles. Verify there is no direct public app origin and that an invited reviewer loses preview access after removal from the host list.

## 12. Observability

- **Logging:** Use host access logs and app events for sign-in success or failure, sign-outs, and server errors. Use host-default retention and review on demand.
- **Metrics:** No dedicated metrics service or formal latency target. Use available host diagnostics and the concurrent-use check in ARD-OPS-001.
- **Tracing:** No distributed tracing for the single app process.
- **Alerting:** No separate alerting service; developer investigates on demand.
- **Sensitive Data Restrictions:** Do not log credentials, cookies, session identifiers, or sensitive endpoint bodies. Restrict log access via host administration and verify redaction in both log sources.

## 13. Deployment Architecture

- **Environments:** Shared non-production preview only. Local development and test are isolated from reviewer access (assumption; workflow TBD under ARC-OQ-003). Do not deploy a production demo environment.
- **Deployment Model:** Build React and serve the pages and FastAPI API on one private origin through EXT-001. Run exactly one FastAPI process behind the gateway. All reviewer traffic passes the gateway; the origin has no public ingress.
- **Configuration Management:** Use preview-only backend configuration for the demo account and expected origin; use the host's managed configuration for access policy and host secrets. Do not put credential values in deployment logs or the frontend build. Keep fake home data separate from production connections.
- **Rollback:** Not in scope for now
- **Infrastructure as Code:** Not in scope for now

## 14. Testing Architecture

Required test levels:

- **Unit tests:** Verify credential comparison, fixed expiry, independent session creation, and session invalidation.
- **Integration tests:** Verify cookie issuance and clearing, home route and API checks, in-place retry, restart invalidation, and app sign-out while retaining host access.
- **Contract tests:** Check request and response shapes, status codes, and safe errors for ARD-API-001 through ARD-API-004; ensure validation errors never echo credential values.
- **End-to-end tests:** An invited reviewer opens the host-protected page, reads the demo credentials, autofills without submitting, signs in, reaches the expected home, and signs out. Test manual entry and bad-credential retry separately, and have the owner and developer independently complete the flow in the shared preview.
- **Security tests:** Validate invite-only coverage, no public app origin, rejected invalid origins, no-store behavior, no credential literals in React artifacts, no sensitive data in logs, and separation from production. Confirm `/home` and its API deny content before app sign-in and after sign-out.
- **Performance tests, where applicable:** Verify concurrent owner and developer sessions per ARD-OPS-001; no formal latency target.

Minimum quality expectations:

- **Coverage Threshold:** Enforced by BuildIQ's build checks
- **Blocking Security Severity:** Enforced by BuildIQ's build checks
- **Required Build/Lint Checks:** Enforced by BuildIQ's build checks

## 15. Architecture Constraints

- ARC-CON-001 — Use the repository-supported React frontend and FastAPI backend as specified in Section 5.
- ARC-CON-002 — Add no paid service for this preview (CON-001). If suitable hosting cannot be verified, do not substitute a public preview.
- ARC-CON-003 — Use a single preview origin and allow backend traffic only from the trusted gateway. No public application ingress.
- ARC-CON-004 — Run one FastAPI process while sessions are in memory. No horizontal scaling or persistent app session store in this preview.
- ARC-CON-005 — Restrict access to invited reviewers, use one shared synthetic account and fake data only, and keep the demo out of production (CON-003).
- ARC-CON-006 — Share only after the developer confirms the host and sign-in and privacy checks pass. There is no fixed release date (CON-002).

## 16. Risks and Trade-offs

| ID | Risk/Trade-off | Impact | Mitigation |
|---|---|---|---|
| ARC-RISK-001 | A gateway or origin misconfiguration exposes visible credentials and content | Breaks the preview privacy boundary | Verify full route coverage, private origin connectivity, and signed-out and uninvited denial before sharing and after access-policy changes. |
| ARC-RISK-002 | No no-cost host meets access, private-origin, or logging needs | The shared preview cannot be released as designed | Resolve ARC-OQ-001 before sharing; do not use a public or paid substitute for the first preview. |
| ARC-RISK-003 | One in-memory store loses sessions on restart and cannot support multiple processes | Reviewers must sign in again; no app session continuity across restarts | Enforce one process and verify predictable re-entry after restart. |
| ARC-RISK-004 | Shared credentials provide no individual app attribution | App logs cannot distinguish the owner from another reviewer using the demo account | Review identities and invitations at the host; use app logs only for operational outcomes. |
| ARC-RISK-005 | A replacement home view could bypass the existing guard or connect to real data | Protected content or production data could be exposed in the preview | Preserve the route guard and fake-data source; recheck direct URL access and data separation when the view changes. |

## 17. Open Architecture Questions

| ID | Question | Owner | Status | Decision/Due Date |
|---|---|---|---|---|
| ARC-OQ-001 | Which verified no-cost host provides per-reviewer invitations and removal, deny-by-default gateway coverage, private origin connectivity, required encryption, and access to host and app logs? Confirm default log retention and reviewer-record retention. Carries forward OQ-001. | Developer | Open — provider and capabilities TBD | Before sharing the preview |
| ARC-OQ-002 | Which repository paths and supported React/FastAPI versions apply to the components? Use the repository-supported layout and versions (assumption); confirm exact values at implementation start. | Developer | Open — paths and versions TBD | At implementation start |
| ARC-OQ-003 | What isolated development and test workflow will validate host integration without exposing a public endpoint? Use local or otherwise isolated execution for non-host-specific checks (assumption) and validate host behavior on the gated preview. | Developer | Open — workflow TBD | Before integration testing |

## 18. Feature Mapping

| Feature | Relevant Components | Decision IDs | Interface IDs | Security IDs |
|---|---|---|---|---|
| FEAT-001 | COMP-001, COMP-002, COMP-003 | ARD-DEC-001, ARD-DEC-002, ARD-DEC-003, ARD-DEC-005 | ARD-API-001, ARD-API-002 | ARD-SEC-001, ARD-SEC-002, ARD-SEC-003 |
| FEAT-002 | COMP-001, COMP-002, COMP-003, COMP-004 | ARD-DEC-001, ARD-DEC-002, ARD-DEC-004, ARD-DEC-005 | ARD-API-003, ARD-API-004 | ARD-SEC-001, ARD-SEC-002, ARD-SEC-003 |