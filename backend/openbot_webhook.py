"""
OpenBot Speed-to-Lead webhook emitter.

Fires a signed, non-blocking, fail-open HTTP POST to the OpenBot webhook
routine whenever a website visitor submits a lead (quote form, quick/hero form,
pricing calculator, /book calendar booking, or chat widget with contact info).

Design rules:
  * Fail-open & fire-and-forget: never blocks or fails the visitor's request.
  * Signed with HMAC-SHA256 over ``<timestamp>.<delivery-id>.<exact-raw-json-body>``
    using ``OPENBOT_SPEED_TO_LEAD_SECRET``.
  * If ``OPENBOT_SPEED_TO_LEAD_SECRET`` is unset, logs once and skips cleanly.
  * Never logs or returns the secret or signature.

Env:
  OPENBOT_SPEED_TO_LEAD_SECRET  HMAC signing secret from OpenBot Routines settings
  OPENBOT_WEBHOOK_URL           Optional override (defaults to the live OpenBot routine URL)
"""
from __future__ import annotations

import asyncio
import hashlib
import hmac
import json
import logging
import os
import re
import time
import uuid
from collections import deque
from datetime import datetime, timezone
from typing import Any, Awaitable, Callable, Optional

logger = logging.getLogger(__name__)

DEFAULT_WEBHOOK_URL = "https://signal.openbot.run/v1/webhooks/0c11973d-513e-454b-aa7b-df5f1dac0b63"
SECRET_ENV = "OPENBOT_SPEED_TO_LEAD_SECRET"
URL_ENV = "OPENBOT_WEBHOOK_URL"
WEBHOOK_TIMEOUT = 8.0
MAX_LOG_EVENTS = 25

_DELIVERY_ID_UNSAFE = re.compile(r"[^a-zA-Z0-9._:-]+")

_recent_events: deque = deque(maxlen=MAX_LOG_EVENTS)
_missing_secret_warned = False
_inflight_tasks: set = set()


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _secret() -> str:
    return (os.environ.get(SECRET_ENV) or "").strip()


def _webhook_url() -> str:
    return (os.environ.get(URL_ENV) or DEFAULT_WEBHOOK_URL).strip()


def is_configured() -> bool:
    return bool(_secret() and _webhook_url())


def reset_state() -> None:
    """Reset in-process warning flag and debug buffer (used by tests)."""
    global _missing_secret_warned
    _missing_secret_warned = False
    _recent_events.clear()


def build_delivery_id(lead_id: str, timestamp: str) -> str:
    """Build a unique delivery ID starting with a letter/digit using [a-zA-Z0-9._:-]."""
    cleaned = _DELIVERY_ID_UNSAFE.sub("-", (lead_id or "").strip()).strip("-._:")
    if not cleaned:
        cleaned = uuid.uuid4().hex[:12]
    ts_clean = _DELIVERY_ID_UNSAFE.sub("", str(timestamp or "").strip()) or str(int(time.time()))
    return f"lead-{cleaned[:48]}-{ts_clean}"


def _preferred_channel(payload: dict[str, Any]) -> str:
    phone = (payload.get("phone") or "").strip()
    email = (payload.get("email") or "").strip()
    if phone:
        return "sms"
    if email:
        return "email"
    return ""


def build_event_body(payload: dict[str, Any], *, occurred_at: Optional[str] = None) -> dict[str, Any]:
    """Convert the canonical lead_webhook payload into the OpenBot lead.created event."""
    endpoint = (payload.get("source_endpoint") or "").strip()
    booking_slot = (payload.get("booking_slot") or "").strip()
    if not booking_slot and endpoint == "POST /api/bookings":
        booking_slot = (payload.get("timeline") or "").strip()

    scope_parts = [
        (payload.get("project_type") or "").strip(),
        (payload.get("notes") or "").strip(),
    ]
    scope = " — ".join(p for p in scope_parts if p)[:1000]

    data = {
        "name": (payload.get("full_name") or "").strip(),
        "phone": (payload.get("phone") or "").strip(),
        "email": (payload.get("email") or "").strip(),
        "address": (payload.get("project_address") or "").strip(),
        "scope": scope,
        "source": (payload.get("lead_source") or "Website").strip() or "Website",
        "preferredChannel": _preferred_channel(payload),
        "bookingSlot": booking_slot,
        "leadId": (payload.get("lead_id") or "").strip(),
        "budget": (payload.get("budget") or "").strip(),
        "timeline": (payload.get("timeline") or "").strip(),
        "notes": (payload.get("notes") or "").strip()[:1000],
        "sourceEndpoint": endpoint,
    }
    return {
        "type": "lead.created",
        "occurredAt": occurred_at or (payload.get("submitted_at") or _now_iso()),
        "data": data,
    }


def sign_request(
    body: dict[str, Any],
    secret: str,
    *,
    timestamp: Optional[str] = None,
    delivery_id: Optional[str] = None,
) -> tuple[bytes, dict[str, str]]:
    """Serialize body once to exact UTF-8 JSON bytes and return (raw_body, headers)."""
    ts = str(timestamp if timestamp is not None else int(time.time()))
    lead_id = str((body.get("data") or {}).get("leadId") or "")
    did = delivery_id or build_delivery_id(lead_id, ts)
    raw_body = json.dumps(body, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    signing_payload = f"{ts}.{did}.".encode("utf-8") + raw_body
    digest = hmac.new(secret.encode("utf-8"), signing_payload, hashlib.sha256).hexdigest()
    headers = {
        "Content-Type": "application/json",
        "x-openbot-timestamp": ts,
        "x-openbot-delivery-id": did,
        "x-openbot-signature": f"sha256={digest}",
    }
    return raw_body, headers


async def _default_post(url: str, raw_body: bytes, headers: dict[str, str]) -> tuple[int, str]:
    import httpx

    async with httpx.AsyncClient(timeout=WEBHOOK_TIMEOUT) as client:
        response = await client.post(url, content=raw_body, headers=headers)
        return response.status_code, (response.text or "")[:500]


async def dispatch_lead(
    payload: dict[str, Any],
    *,
    sender: Optional[Callable[[str, bytes, dict[str, str]], Awaitable[tuple[int, str]]]] = None,
    timestamp: Optional[str] = None,
    delivery_id: Optional[str] = None,
) -> dict[str, Any]:
    """Send one signed lead.created webhook to OpenBot. Never raises."""
    global _missing_secret_warned
    started = datetime.now(timezone.utc)
    secret = _secret()
    url = _webhook_url()
    event: dict[str, Any] = {
        "sent_at": started.isoformat(),
        "lead_source": payload.get("lead_source"),
        "lead_id": payload.get("lead_id"),
        "source_endpoint": payload.get("source_endpoint"),
        "status": None,
        "delivery_id": None,
        "error": None,
    }
    if not secret:
        if not _missing_secret_warned:
            logger.info(
                "openbot_webhook: %s not set — speed-to-lead webhook skipped.",
                SECRET_ENV,
            )
            _missing_secret_warned = True
        event["error"] = f"{SECRET_ENV} not configured"
        _recent_events.appendleft(event)
        return event
    if not url:
        event["error"] = f"{URL_ENV} is empty"
        _recent_events.appendleft(event)
        return event

    try:
        body = build_event_body(payload)
        raw_body, headers = sign_request(
            body,
            secret,
            timestamp=timestamp,
            delivery_id=delivery_id,
        )
        event["delivery_id"] = headers["x-openbot-delivery-id"]
        post_fn = sender or _default_post
        status_code, response_snippet = await post_fn(url, raw_body, headers)
        event["status"] = status_code
        event["response_snippet"] = (response_snippet or "")[:300]
        if status_code >= 400:
            event["error"] = f"HTTP {status_code}"
            logger.warning(
                "openbot_webhook: delivery=%s source=%s -> HTTP %s",
                event["delivery_id"],
                payload.get("lead_source"),
                status_code,
            )
        else:
            logger.info(
                "openbot_webhook: delivery=%s source=%s -> HTTP %s (%s ms)",
                event["delivery_id"],
                payload.get("lead_source"),
                status_code,
                int((datetime.now(timezone.utc) - started).total_seconds() * 1000),
            )
    except Exception as exc:  # noqa: BLE001 — fail-open; never block lead capture
        event["error"] = f"{type(exc).__name__}: {str(exc)[:250]}"
        logger.warning(
            "openbot_webhook: POST failed for source=%s -> %s",
            payload.get("lead_source"),
            type(exc).__name__,
        )
    _recent_events.appendleft(event)
    return event


def dispatch_lead_background(
    payload: dict[str, Any],
    *,
    sender: Optional[Callable[[str, bytes, dict[str, str]], Awaitable[tuple[int, str]]]] = None,
) -> None:
    """Fire-and-forget dispatch safe to call from any request handler. Never raises."""
    global _missing_secret_warned
    if not _secret():
        if not _missing_secret_warned:
            logger.info(
                "openbot_webhook: %s not set — speed-to-lead webhook skipped.",
                SECRET_ENV,
            )
            _missing_secret_warned = True
        return

    async def _run() -> None:
        await dispatch_lead(payload, sender=sender)

    try:
        task = asyncio.create_task(_run())
        _inflight_tasks.add(task)
        task.add_done_callback(_inflight_tasks.discard)
    except RuntimeError:
        try:
            asyncio.run(_run())
        except Exception as exc:  # noqa: BLE001
            logger.warning("openbot_webhook: sync fallback failed: %s", type(exc).__name__)


def recent_events(limit: int = 25) -> list[dict[str, Any]]:
    return list(_recent_events)[: max(1, min(limit, MAX_LOG_EVENTS))]
