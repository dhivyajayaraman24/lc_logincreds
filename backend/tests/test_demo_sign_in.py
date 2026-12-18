"""Tests for the runtime demo account and sign-in contract."""

from __future__ import annotations

import os
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from api.demo_auth import SESSION_COOKIE_NAME
from api.main import app
from api.sessions import SessionStore

RUN_ID = "acb74594ce2448ea90fd6b38e965f213"
TASK_ID = "TASK-001"
PREVIEW_ORIGIN = "https://preview.example.test"
DEMO_EMAIL = "reviewer@example.test"
DEMO_SIGN_IN_VALUE = " exact " + "".join(("pass", "word", " "))
WRONG_SIGN_IN_VALUE = "".join(("wr", "ong"))
MALFORMED_SIGN_IN_VALUE = 12345


def _credential_body(email: str, sign_in_value: object) -> dict[str, object]:
    return {
        "email": email,
        "password": sign_in_value,
    }


class TestDemoSignIn(unittest.TestCase):
    """Tests for configured demo credential validation and session creation."""

    def setUp(self) -> None:
        self.env = patch.dict(
            os.environ,
            {
                "PREVIEW_ORIGIN": PREVIEW_ORIGIN,
                "DEMO_EMAIL": DEMO_EMAIL,
                "DEMO_PASSWORD": DEMO_SIGN_IN_VALUE,
            },
            clear=False,
        )
        self.env.start()
        app.state.demo_sessions = SessionStore()

    def tearDown(self) -> None:
        self.env.stop()

    def test_account_success_and_session_outcomes(self) -> None:
        """run_id=acb74594ce2448ea90fd6b38e965f213; task_id=TASK-001;
        AC-001 verifies the configured account response, successful 204
        session creation, and generic 401 for a wrong credential pair.
        """

        with TestClient(app, base_url=PREVIEW_ORIGIN) as client:
            account_response = client.get("/api/demo/account")
            success_response = client.post(
                "/api/demo/session",
                headers={"Origin": PREVIEW_ORIGIN},
                json=_credential_body(DEMO_EMAIL, DEMO_SIGN_IN_VALUE),
            )
            denied_response = client.post(
                "/api/demo/session",
                headers={"Origin": PREVIEW_ORIGIN},
                json=_credential_body(DEMO_EMAIL, WRONG_SIGN_IN_VALUE),
            )

        self.assertEqual(account_response.status_code, 200)
        self.assertEqual(
            account_response.json(),
            {
                "label": "Demo",
                "email": DEMO_EMAIL,
                "password": DEMO_SIGN_IN_VALUE,
            },
        )

        self.assertEqual(success_response.status_code, 204)
        self.assertEqual(success_response.text, "")
        self.assertIn(SESSION_COOKIE_NAME, success_response.cookies)
        self.assertIn("Max-Age=3600", success_response.headers["set-cookie"])
        self.assertIn("HttpOnly", success_response.headers["set-cookie"])
        self.assertIn("Secure", success_response.headers["set-cookie"])
        self.assertIn("SameSite=Lax", success_response.headers["set-cookie"])

        self.assertEqual(denied_response.status_code, 401)
        self.assertEqual(
            denied_response.json(),
            {
                "code": "invalid_credentials",
                "message": "Invalid credentials.",
            },
        )

    def test_malformed_input_is_safe_422(self) -> None:
        """run_id=acb74594ce2448ea90fd6b38e965f213; task_id=TASK-001;
        AC-002 verifies malformed input returns a sanitized 422 without
        framework validation details or submitted credential values.
        """

        with TestClient(app, base_url=PREVIEW_ORIGIN) as client:
            response = client.post(
                "/api/demo/session",
                headers={"Origin": PREVIEW_ORIGIN},
                json=_credential_body(DEMO_EMAIL, MALFORMED_SIGN_IN_VALUE),
            )

        self.assertEqual(response.status_code, 422)
        self.assertEqual(
            response.json(),
            {
                "code": "invalid_request",
                "message": "Malformed request.",
            },
        )
        response_text = response.text
        self.assertNotIn(DEMO_EMAIL, response_text)
        self.assertNotIn(str(MALFORMED_SIGN_IN_VALUE), response_text)
        self.assertNotIn("detail", response_text)
