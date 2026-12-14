"""Offline unit tests for OpenBot speed-to-lead signed webhook delivery."""
import asyncio
import hashlib
import hmac
import json
import logging
import os
import re
import sys
import unittest
from pathlib import Path
from unittest import mock

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import openbot_webhook  # noqa: E402

DELIVERY_ID_RE = re.compile(r"^[a-zA-Z0-9][a-zA-Z0-9._:-]*$")


def _sample_payload(**overrides):
    payload = {
        "full_name": "Jane Doe",
        "phone": "504-555-0199",
        "email": "jane@example.com",
        "project_address": "70115",
        "project_type": "Microcement shower",
        "budget": "$6,000-$10,000",
        "timeline": "2026-12-18 10:00 AM",
        "notes": "Seamless walk-in shower with bench",
        "lead_source": "Website Booking",
        "submitted_at": "2026-12-14T21:00:00+00:00",
        "lead_id": "abc-123",
        "source_endpoint": "POST /api/bookings",
        "booking_slot": "2026-12-18T10:00:00-06:00",
    }
    payload.update(overrides)
    return payload


class TestOpenBotWebhook(unittest.TestCase):
    def setUp(self):
        openbot_webhook.reset_state()

    def tearDown(self):
        openbot_webhook.reset_state()

    def test_hmac_signature_headers_and_body_schema(self):
        secret = "test-signing-secret-xyz"
        body = openbot_webhook.build_event_body(_sample_payload())
        raw_body, headers = openbot_webhook.sign_request(
            body,
            secret,
            timestamp="1765746000",
            delivery_id="lead-abc-123-1765746000",
        )

        # Body format matches OpenBot webhook routine contract
        decoded = json.loads(raw_body.decode("utf-8"))
        self.assertEqual(decoded["type"], "lead.created")
        self.assertEqual(decoded["occurredAt"], "2026-12-14T21:00:00+00:00")
        data = decoded["data"]
        self.assertEqual(data["name"], "Jane Doe")
        self.assertEqual(data["phone"], "504-555-0199")
        self.assertEqual(data["email"], "jane@example.com")
        self.assertEqual(data["address"], "70115")
        self.assertIn("Microcement shower", data["scope"])
        self.assertEqual(data["source"], "Website Booking")
        self.assertEqual(data["preferredChannel"], "sms")
        self.assertEqual(data["bookingSlot"], "2026-12-18T10:00:00-06:00")
        self.assertEqual(data["leadId"], "abc-123")

        # Required headers and exact HMAC-SHA256 signature over exact raw JSON bytes
        self.assertEqual(headers["Content-Type"], "application/json")
        self.assertEqual(headers["x-openbot-timestamp"], "1765746000")
        self.assertEqual(headers["x-openbot-delivery-id"], "lead-abc-123-1765746000")
        self.assertRegex(headers["x-openbot-delivery-id"], DELIVERY_ID_RE)

        expected_input = b"1765746000.lead-abc-123-1765746000." + raw_body
        expected_sig = "sha256=" + hmac.new(
            secret.encode("utf-8"), expected_input, hashlib.sha256
        ).hexdigest()
        self.assertEqual(headers["x-openbot-signature"], expected_sig)

    def test_delivery_id_sanitizes_unsafe_chars_and_handles_missing_id(self):
        did1 = openbot_webhook.build_delivery_id("  !!lead/with spaces?#1  ", "1765746000")
        self.assertRegex(did1, DELIVERY_ID_RE)
        self.assertTrue(did1.startswith("lead-"))

        did2 = openbot_webhook.build_delivery_id("", "1765746000")
        self.assertRegex(did2, DELIVERY_ID_RE)
        self.assertTrue(did2.startswith("lead-"))

    def test_preferred_channel_falls_back_to_email_when_no_phone(self):
        body = openbot_webhook.build_event_body(_sample_payload(phone="", email="only@example.com"))
        self.assertEqual(body["data"]["preferredChannel"], "email")

    def test_missing_secret_logs_once_and_skips_cleanly(self):
        calls = []

        async def fake_sender(url, raw_body, headers):
            calls.append((url, raw_body, headers))
            return 200, "ok"

        with mock.patch.dict(os.environ, {}, clear=False):
            os.environ.pop("OPENBOT_SPEED_TO_LEAD_SECRET", None)
            os.environ.pop("OPENBOT_WEBHOOK_URL", None)
            with self.assertLogs(openbot_webhook.logger, level="INFO") as cm:
                ev1 = asyncio.run(openbot_webhook.dispatch_lead(_sample_payload(), sender=fake_sender))
                ev2 = asyncio.run(openbot_webhook.dispatch_lead(_sample_payload(), sender=fake_sender))
                openbot_webhook.dispatch_lead_background(_sample_payload(), sender=fake_sender)

        self.assertEqual(calls, [])
        self.assertEqual(ev1["error"], "OPENBOT_SPEED_TO_LEAD_SECRET not configured")
        self.assertEqual(ev2["error"], "OPENBOT_SPEED_TO_LEAD_SECRET not configured")
        skip_logs = [m for m in cm.output if "OPENBOT_SPEED_TO_LEAD_SECRET not set" in m]
        self.assertEqual(len(skip_logs), 1, f"Expected single log-once warning, got: {skip_logs}")

    def test_dispatch_uses_default_url_and_verifies_signed_bytes(self):
        calls = []
        secret = "s3cr3t-openbot-key"

        async def fake_sender(url, raw_body, headers):
            calls.append((url, raw_body, headers))
            return 202, '{"accepted":true}'

        with mock.patch.dict(os.environ, {"OPENBOT_SPEED_TO_LEAD_SECRET": secret}, clear=False):
            os.environ.pop("OPENBOT_WEBHOOK_URL", None)
            ev = asyncio.run(
                openbot_webhook.dispatch_lead(
                    _sample_payload(),
                    sender=fake_sender,
                    timestamp="1765746123",
                )
            )

        self.assertEqual(len(calls), 1)
        url, raw_body, headers = calls[0]
        self.assertEqual(url, openbot_webhook.DEFAULT_WEBHOOK_URL)
        self.assertEqual(ev["status"], 202)
        self.assertIsNone(ev["error"])
        self.assertNotIn(secret, json.dumps(ev))

        ts = headers["x-openbot-timestamp"]
        did = headers["x-openbot-delivery-id"]
        self.assertRegex(did, DELIVERY_ID_RE)
        expected_sig = "sha256=" + hmac.new(
            secret.encode("utf-8"),
            f"{ts}.{did}.".encode("utf-8") + raw_body,
            hashlib.sha256,
        ).hexdigest()
        self.assertEqual(headers["x-openbot-signature"], expected_sig)

    def test_custom_url_override(self):
        calls = []

        async def fake_sender(url, raw_body, headers):
            calls.append(url)
            return 200, "ok"

        with mock.patch.dict(
            os.environ,
            {
                "OPENBOT_SPEED_TO_LEAD_SECRET": "abc",
                "OPENBOT_WEBHOOK_URL": "https://example.test/v1/webhooks/custom",
            },
            clear=False,
        ):
            asyncio.run(openbot_webhook.dispatch_lead(_sample_payload(), sender=fake_sender))

        self.assertEqual(calls, ["https://example.test/v1/webhooks/custom"])

    def test_fail_open_on_exception_and_http_500(self):
        secret = "super-secret-do-not-leak"

        async def boom_sender(url, raw_body, headers):
            raise TimeoutError("simulated timeout")

        async def error_sender(url, raw_body, headers):
            return 500, "internal server error"

        with mock.patch.dict(os.environ, {"OPENBOT_SPEED_TO_LEAD_SECRET": secret}, clear=False):
            with self.assertLogs(openbot_webhook.logger, level="WARNING") as cm:
                ev_boom = asyncio.run(openbot_webhook.dispatch_lead(_sample_payload(), sender=boom_sender))
                ev_500 = asyncio.run(openbot_webhook.dispatch_lead(_sample_payload(), sender=error_sender))

        self.assertIn("TimeoutError", ev_boom["error"])
        self.assertEqual(ev_500["status"], 500)
        self.assertEqual(ev_500["error"], "HTTP 500")
        combined = json.dumps([ev_boom, ev_500]) + "\n".join(cm.output)
        self.assertNotIn(secret, combined)

    def test_background_dispatch_does_not_block_or_raise_on_running_loop(self):
        calls = []

        async def boom_sender(url, raw_body, headers):
            calls.append(url)
            raise RuntimeError("network down")

        async def _main():
            with mock.patch.dict(os.environ, {"OPENBOT_SPEED_TO_LEAD_SECRET": "k"}, clear=False):
                openbot_webhook.dispatch_lead_background(_sample_payload(), sender=boom_sender)
                tasks = list(openbot_webhook._inflight_tasks)
                self.assertEqual(len(tasks), 1)
                await asyncio.gather(*tasks)

        asyncio.run(_main())
        self.assertEqual(len(calls), 1)
        self.assertEqual(len(openbot_webhook.recent_events()), 1)
        self.assertIn("RuntimeError", openbot_webhook.recent_events()[0]["error"])


if __name__ == "__main__":
    unittest.main()
