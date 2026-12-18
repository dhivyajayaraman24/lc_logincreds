"""Tests for the FastAPI health contract."""

import os
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from api.main import app

PREVIEW_ORIGIN = "https://preview.example.test"


class TestHealthContract(unittest.TestCase):
    """Tests for the stable health endpoint contract."""

    def test_health_returns_ok_contract(self) -> None:
        """Verify the required health response."""

        # run_id=da60dfbf123e4c26be560528b7b2c746; task_id=TASK-001;
        # AC-001 verifies GET /api/health returns 200 JSON {"status": "ok"}.
        with (
            patch.dict(
                os.environ,
                {
                    "PREVIEW_ORIGIN": PREVIEW_ORIGIN,
                    "DEMO_EMAIL": "reviewer.demo@example.test",
                    "DEMO_PASSWORD": "demo passphrase",  # nosec B105
                },
                clear=False,
            ),
            TestClient(app, base_url=PREVIEW_ORIGIN) as client,
        ):
            response = client.get("/api/health")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok"})
