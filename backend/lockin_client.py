"""Tell GEAUXleads a /book visit was just booked, so same-day lock-in can start.

The website API POSTs to /api/lockin/booked with LOCKIN_WEBHOOK_SECRET.
A missing secret or a failed call never blocks the customer booking.
The secret is never logged or returned.
"""
from __future__ import annotations

import logging
import os
from typing import Any, Optional

import httpx

log = logging.getLogger(__name__)

DEFAULT_LOCKIN_URL = "https://geauxleads.onrender.com/api/lockin/booked"
SECRET_ENV = "LOCKIN_WEBHOOK_SECRET"
URL_ENV = "GEAUXLEADS_LOCKIN_URL"
HEADER = "x-lockin-secret"
TIMEOUT = 8.0


def configured() -> bool:
    return bool((os.environ.get(SECRET_ENV) or "").strip())


def _url() -> str:
    return (os.environ.get(URL_ENV) or DEFAULT_LOCKIN_URL).strip()


def notify_booking(
    *,
    name: str,
    phone: str,
    slot_iso: str,
    source: str = "book",
    dry_run: bool = False,
    client: Optional[httpx.Client] = None,
) -> Optional[dict[str, Any]]:
    """POST the booking to GEAUXleads. Returns the JSON body, or None if skipped/failed."""
    secret = (os.environ.get(SECRET_ENV) or "").strip()
    if not secret:
        log.info("Lock-in notify skipped: %s is not set", SECRET_ENV)
        return None
    if not (phone or "").strip() or not (slot_iso or "").strip():
        log.info("Lock-in notify skipped: missing phone or slot")
        return None
    payload = {
        "name": (name or "").strip(),
        "phone": phone.strip(),
        "slot_iso": slot_iso.strip(),
        "source": source,
        "dry_run": bool(dry_run),
    }
    headers = {HEADER: secret, "Content-Type": "application/json"}
    own = client is None
    http = client or httpx.Client(timeout=TIMEOUT)
    try:
        res = http.post(_url(), json=payload, headers=headers)
        res.raise_for_status()
        return res.json() if res.content else {"ok": True}
    except Exception as exc:  # noqa: BLE001 - never raise into the booking path
        log.warning("Lock-in notify failed: %s", type(exc).__name__)
        return None
    finally:
        if own:
            http.close()
