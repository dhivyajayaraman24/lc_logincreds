"""In-process opaque session storage for the demo preview."""

from __future__ import annotations

import secrets
import threading
import time
from dataclasses import dataclass

SESSION_TTL_SECONDS = 3600


@dataclass(frozen=True)
class SessionRecord:
    """Stored demo session metadata."""

    session_id: str
    issued_at: int
    expires_at: int


class SessionStore:
    """Per-process store for opaque demo sessions."""

    def __init__(self) -> None:
        self._records: dict[str, SessionRecord] = {}
        self._lock = threading.Lock()

    def create(self) -> SessionRecord:
        """Create a cryptographically random opaque session record."""

        issued_at = int(time.time())
        record = SessionRecord(
            session_id=self._new_session_id(),
            issued_at=issued_at,
            expires_at=issued_at + SESSION_TTL_SECONDS,
        )

        with self._lock:
            self._purge_expired_locked(int(time.time()))
            while record.session_id in self._records:
                record = SessionRecord(
                    session_id=self._new_session_id(),
                    issued_at=issued_at,
                    expires_at=issued_at + SESSION_TTL_SECONDS,
                )
            self._records[record.session_id] = record

        return record

    def lookup(self, session_id: str) -> SessionRecord | None:
        """Return an unexpired record or None."""

        with self._lock:
            now = int(time.time())
            self._purge_expired_locked(now)
            record = self._records.get(session_id)
            if record is None or record.expires_at <= now:
                if record is not None:
                    self._records.pop(session_id, None)
                return None

            return record

    def invalidate(self, session_id: str) -> None:
        """Remove a session if present and purge other expired records."""

        with self._lock:
            self._purge_expired_locked(int(time.time()))
            self._records.pop(session_id, None)

    def _purge_expired_locked(self, now: int) -> None:
        expired_ids = [
            session_id
            for session_id, record in self._records.items()
            if record.expires_at <= now
        ]
        for session_id in expired_ids:
            self._records.pop(session_id, None)

    @staticmethod
    def _new_session_id() -> str:
        return secrets.token_urlsafe(32)
