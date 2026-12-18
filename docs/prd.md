# Product Requirements Document (PRD)

## Document Metadata

- **Product/Application:** Private Demo Login
- **Version:** 1.0

---

## 1. Executive Summary

Build a simple login page for a small business to demonstrate a working sign-in flow before the rest of the app is ready. The page displays one shared test account labeled **Demo only** and offers a **Use demo account** button that fills in the form.

The business owner, developer, and invited internal reviewers access the demo through a private, non-production preview. After signing in to the preview host, they can use the credentials shown on the page to enter the app without requesting a separate account or password.

## 2. Problem Statement

The business owner and developer need a shared way to try the sign-in flow before the main app is complete. Reviewers need to reach the app without asking someone to send them credentials, while the preview itself must remain closed to uninvited visitors. No existing sign-in usage data was provided.

## 3. Product Vision

An invited reviewer opens the private preview, signs in to the host, and sees everything needed to try the demo. They can sign in, reach the main app screen or its sample-data placeholder, and sign out to repeat the flow.

## 4. Goals and Success Measures

### 4.1 Goals

- Demonstrate a working sign-in and sign-out flow using one shared test account.
- Let invited reviewers enter the demo using only the app credentials displayed on the login page after passing the host's access check.
- Keep the preview and its fake data separate from production.

### 4.2 Success Measures

| ID | Measure | Baseline | Target | Measurement Method |
|---|---|---|---|---|
| KPI-001 | Invited reviewers can sign in to the demo without requesting app credentials | Not measured before the first demo | The owner and developer each reach the main or placeholder screen using the displayed account | Have the owner and developer independently open the preview, sign in to the host, and complete the app sign-in flow |
| KPI-002 | Preview access remains invite-only | Preview host not yet confirmed | A visitor without an invitation cannot see the demo login page, credentials, or app content | Open the login and app URLs using an uninvited account and a signed-out browser |

## 5. Scope

### 5.1 In Scope

- A private, invite-only preview separate from production.
- An email and password form, visible **Demo only** credentials, and a **Use demo account** autofill button.
- One shared demo account, incorrect-credential feedback, retry, and app sign-out.
- Navigation to the main app screen, or to a placeholder home with clearly labeled fake sample data if the main screen is not ready.

### 5.2 Out of Scope

- Public access, production authentication, and production data.
- Separate demo roles or accounts, self-registration, and password recovery.
- Building the rest of the app beyond the placeholder needed for the demo.

## 6. Personas and Users

### PERSONA-001 — Business Owner and Internal Reviewers

- **Description:** The small business owner and invited internal reviewers who try the demo.
- **Primary Need:** Enter the demo and see the app without requesting a separate app account or password.
- **Key Pain Point:** Credentials shared separately would add friction to a simple walkthrough.

### PERSONA-002 — Developer

- **Description:** The developer who prepares and verifies the shared preview.
- **Primary Need:** Access the same preview as the owner and verify sign-in, navigation, sign-out, and access restrictions.
- **Key Pain Point:** A no-cost host with invite-only access has not yet been confirmed.

## 7. Assumptions and Dependencies

### Assumptions

- ASM-001 — The fallback home screen can be implemented independently of the rest of the app (assumption).

### Dependencies

- DEP-001 — The developer must verify a preview host that supports invite-only sign-in at no additional cost before sharing the preview. See OQ-001.
- DEP-002 — The post-login destination depends on whether the main app screen is ready. If it is not, the placeholder is the release destination.

## 8. Functional Requirements

### PRD-FR-001 — Display and Autofill the Demo Account

- **Priority:** Must
- **Feature:** FEAT-001
- **Persona:** PERSONA-001, PERSONA-002

**Requirement**

The system shall show an email field, a password field, a sign-in control, and one shared account labeled **Demo only**: email `xyz@gmail.com`, password `xyz`. A **Use demo account** button shall fill both fields without submitting the form.

**Business Rationale**

Invited reviewers can try the demo without receiving app credentials separately.

**Acceptance Criteria**

1. After signing in to the preview host, an invited reviewer can read both exact credential values on the login page without inspecting the page source.
2. Selecting **Use demo account** fills both fields with the displayed values and leaves the reviewer on the login page until they submit the form.
3. The reviewer can also enter the credentials manually.

---

### PRD-FR-002 — Validate Sign-In and Allow Retry

- **Priority:** Must
- **Feature:** FEAT-001
- **Persona:** PERSONA-001, PERSONA-002

**Requirement**

The system shall accept the shared demo credentials. If the email or password is incorrect, it shall keep the reviewer on the login page, show a short error, and allow another attempt using the displayed account.

**Acceptance Criteria**

1. Submitting `xyz@gmail.com` and `xyz`, whether entered manually or through autofill, signs the reviewer in to the demo app.
2. Changing either value to an incorrect value and submitting leaves the reviewer on the login page, shows an error, and does not open the home screen.
3. After an unsuccessful attempt, the reviewer can select **Use demo account** and successfully submit again without reloading the page.

### PRD-FR-003 — Open the App Home After Sign-In

- **Priority:** Must
- **Feature:** FEAT-002
- **Persona:** PERSONA-001, PERSONA-002

**Requirement**

The system shall navigate a signed-in reviewer to the main app screen when it is ready, or to a placeholder home when it is not. Any data shown in the preview shall be fake, and placeholder sample data shall be clearly labeled.

**Acceptance Criteria**

1. Successful sign-in opens the main app screen if it is ready; otherwise, it opens a placeholder home with visible, clearly labeled sample data.
2. The owner and developer reach the same destination using the shared account. Neither sees real customer or production data.
3. An invited reviewer who has signed in to the host but not to the demo app cannot load home content by opening the home URL directly.

### PRD-FR-004 — Sign Out of the Demo App

- **Priority:** Must
- **Feature:** FEAT-002
- **Persona:** PERSONA-001, PERSONA-002

**Requirement**

The system shall provide a **Sign out** button on the app home screen that ends the demo app session and returns the reviewer to the login page without ending the preview host session.

**Acceptance Criteria**

1. Selecting **Sign out** returns the reviewer to the page showing the **Demo only** credentials without prompting them to sign in to the host again.
2. Opening the home URL after signing out does not show home content until the reviewer signs back in to the demo app.

## 9. Non-Functional Requirements

### PRD-NFR-001 — Keep the Preview Private and Separate from Production

- **Category:** Security
- **Priority:** Must

**Requirement**

The system shall require invite-only preview host sign-in before serving the demo login page, displayed credentials, or app content. The shared test account shall be usable only in the non-production demo.

**Acceptance Criteria**

1. A signed-out visitor and a signed-in but uninvited visitor cannot view the demo login page, displayed credentials, or home content by opening either preview URL directly.
2. An invited reviewer can reach the demo login page after signing in to the host, and no separate app account is needed to use the displayed credentials.
3. The release check verifies that the preview does not use production data and that the shared demo credentials do not grant production access.

## 10. User Journeys

### JOURNEY-001 — Enter and Leave the Private Demo

1. The invited reviewer opens the shared preview link and signs in to the preview host.
2. They see the **Demo only** account and click **Use demo account**, or enter the displayed credentials manually.
3. They submit the form and reach the main app screen or the placeholder home. If they enter incorrect credentials, they see an error and can retry from the same page.
4. They select **Sign out** and return to the demo login page while remaining signed in to the host.

**Related Requirements:** PRD-FR-001, PRD-FR-002, PRD-FR-003, PRD-FR-004, PRD-NFR-001

## 11. Feature Breakdown

### FEAT-001 — Demo Sign-In

- **Summary:** Display the shared demo account, autofill the form, and validate submissions behind the preview host's access check.
- **Priority:** Must
- **Related Requirements:** PRD-FR-001, PRD-FR-002, PRD-NFR-001

### FEAT-002 — Demo Home and Sign-Out

- **Summary:** Open the app home or placeholder after sign-in and let reviewers sign out of the demo without losing host access.
- **Priority:** Must
- **Related Requirements:** PRD-FR-003, PRD-FR-004, PRD-NFR-001

## 12. Constraints

- CON-001 — Do not add a paid service for the first preview.
- CON-002 — There is no fixed deadline. Share the preview as soon as the sign-in and privacy checks pass.
- CON-003 — The preview is for the owner, developer, and invited internal reviewers only. Use fake data and do not expose the demo in production.

## 13. Risks

| ID | Risk | Impact | Likelihood | Mitigation |
|---|---|---|---|---|
| RISK-001 | A public preview would expose the shared app credentials to uninvited visitors | High | Not assessed | Verify invite-only access before sharing and keep preview data separate from production |
| RISK-002 | No suitable no-cost host is available | High | Not assessed | Have the developer confirm a suitable host before rollout; do not substitute a public preview |
| RISK-003 | The main screen is not ready for the first preview | Low | Not assessed | Route successful sign-ins to the placeholder with clearly labeled sample data |

## 14. Open Questions

| ID | Question | Owner | Status | Decision/Due Date |
|---|---|---|---|---|
| OQ-001 | Which no-cost preview host supports invite-only access for the owner, developer, and internal reviewers on both the login and home URLs? | Developer | Open | Before sharing the preview |

## 15. Release and Rollout Considerations

- **Target Release:** First private preview, as soon as the sign-in and privacy checks pass and the developer confirms a no-cost host.
- **Rollout Approach:** Invite the owner, developer, and internal reviewers through the host and share the private preview link. Do not publish it publicly.
- **Migration Considerations:** No accounts or production data need to be migrated for this demo.
- **Training/Support Considerations:** The login page's credential display and autofill button make a separate app credential handoff unnecessary. The developer verifies host access before sharing the link.

## 16. Definition of Product Success

The product is successful when:

- The owner and developer can independently open the private preview and reach the app home using the credentials shown on the demo login page.
- Uninvited visitors cannot view the demo login page, credentials, or app content, and the preview shows no real data.
- All Must-priority requirements are accepted.
- Required quality, security, and compliance outcomes are evidenced.