"""Offline unit + guardrail tests for playbook copy, /contractors B2B intake,
pricing calculator context preservation, and /book prefilled context wiring.

Runs under both `python -m unittest` (zero third-party deps required) and `pytest`
(exercising FastAPI TestClient end-to-end when fastapi/httpx are installed).
"""
import importlib.util
import re
import sys
import types
import unittest
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = BACKEND_DIR.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

# Stub httpx minimally if running in a stdlib-only environment so pure mapping
# helpers in lead_webhook / airtable_leads can still be imported and tested.
_REAL_HTTPX = importlib.util.find_spec("httpx") is not None
if not _REAL_HTTPX and "httpx" not in sys.modules:
    _stub_httpx = types.ModuleType("httpx")
    _stub_httpx.Response = object
    _stub_httpx.AsyncClient = object
    _stub_httpx.TimeoutException = TimeoutError
    sys.modules["httpx"] = _stub_httpx

import airtable_leads  # noqa: E402
import chat_service  # noqa: E402
import followup_service  # noqa: E402
import lead_webhook  # noqa: E402
import notifications  # noqa: E402
import openbot_webhook  # noqa: E402
import schedule_service  # noqa: E402

_HAS_FASTAPI = importlib.util.find_spec("fastapi") is not None and _REAL_HTTPX


class TestPayloadAndNotificationWiring(unittest.TestCase):
    def test_calculator_payload_maps_into_airtable_openbot_and_email(self):
        notes = (
            "Pricing Calculator: Microcement · 160 sq ft · "
            "estimate $3,000–$5,600 · tone: French Quarter Alabaster"
        )
        p = lead_webhook.build_lead_payload(
            "Pricing Calculator",
            full_name="Dana Homeowner",
            email="dana@example.com",
            project_type="Microcement",
            budget="$3,000–$5,600",
            notes=notes,
            lead_id="calc-1",
            source_endpoint="POST /api/leads/quick",
        )
        self.assertEqual(p["budget"], "$3,000–$5,600")
        self.assertIn("French Quarter Alabaster", p["notes"])

        at_fields = airtable_leads.build_fields(p)
        self.assertEqual(at_fields["Source"], "Website")
        self.assertEqual(at_fields["Contact email"], "dana@example.com")
        self.assertIn("Rough estimate / budget: $3,000–$5,600", at_fields["Notes"])
        self.assertIn("French Quarter Alabaster", at_fields["Notes"])

        ob_event = openbot_webhook.build_event_body(p)
        self.assertEqual(ob_event["data"]["budget"], "$3,000–$5,600")
        self.assertIn("French Quarter Alabaster", ob_event["data"]["scope"])

        html = notifications._build_estimate_confirmation_html(
            {
                "name": "Dana Homeowner",
                "project_type": "Microcement",
                "project_description": notes,
            }
        )
        self.assertIn("$3,000–$5,600", html)
        self.assertIn("160 sq ft", html)
        self.assertIn("up to 88 sq ft", html)
        self.assertIn("50% deposit", html)
        self.assertNotIn("10-year", html.lower())

    def test_contractors_sample_board_payload_maps_cleanly(self):
        p = lead_webhook.build_lead_payload(
            "Contractor Sample Board Request",
            full_name="Lindsay Woolf (Woolf Architecture)",
            phone="504-555-0192",
            email="lindsay@example.com",
            project_address="70115",
            project_type="Residential B2B — Physical sample board drop-off",
            notes="Trade role: Architect | Sample finishes: French Quarter Alabaster, Warm Linen Wetroom Finish",
            lead_id="gc-1",
            source_endpoint="POST /api/leads/quick",
        )
        at_fields = airtable_leads.build_fields(p)
        self.assertEqual(at_fields["Contact phone"], "504-555-0192")
        self.assertEqual(at_fields["Address"], "70115")
        self.assertIn("Contractor Sample Board Request", at_fields["Notes"])
        self.assertIn("Warm Linen Wetroom Finish", at_fields["Notes"])

    def test_booking_payload_includes_slot_budget_and_sample_dropoff_type(self):
        type_ids = [t["id"] for t in schedule_service.APPOINTMENT_TYPES]
        self.assertIn("sample_dropoff", type_ids)
        self.assertIn("walkthrough", type_ids)

        p = lead_webhook.build_lead_payload(
            "Website Booking",
            full_name="Marcus Builder",
            phone="504-555-0188",
            email="marcus@example.com",
            project_address="70124",
            project_type="Residential GC / Designer Trade Walk",
            budget="$6,000–$10,000",
            timeline="2026-12-28 10:00 AM",
            notes="Finish: Smoked Industrial Concrete | Bring 4 sample boards",
            lead_id="bk-1",
            source_endpoint="POST /api/bookings",
            booking_slot="2026-12-28T10:00:00-06:00",
        )
        at_fields = airtable_leads.build_fields(p)
        self.assertIn("Booked slot: 2026-12-28T10:00:00-06:00", at_fields["Notes"])
        self.assertIn("Rough estimate / budget: $6,000–$10,000", at_fields["Notes"])
        self.assertIn("Smoked Industrial Concrete", at_fields["Notes"])

    def test_quick_lead_and_booking_schemas_in_server_accept_context_fields(self):
        server_py = (BACKEND_DIR / "server.py").read_text(encoding="utf-8")
        # QuickLead must accept project_description, notes, budget, finish_tone
        ql_match = re.search(r"class QuickLead\(BaseModel\):.*?(?=\n@api_router|\nclass )", server_py, re.S)
        self.assertIsNotNone(ql_match)
        ql_block = ql_match.group(0)
        for field in ("project_description", "notes", "budget", "timeline", "finish_tone"):
            self.assertIn(field, ql_block, f"QuickLead missing {field}")
        self.assertIn('"contractors_sample_board": "Contractor Sample Board Request"', server_py)
        self.assertIn('"contractors_intake": "Contractor Partner Inquiry"', server_py)

        # BookingRequest must accept finish_tone and budget
        bk_match = re.search(r"class BookingRequest\(BaseModel\):.*?(?=\n@api_router|\nclass )", server_py, re.S)
        self.assertIsNotNone(bk_match)
        bk_block = bk_match.group(0)
        for field in ("finish_tone", "budget", "project_type", "zip_code"):
            self.assertIn(field, bk_block, f"BookingRequest missing {field}")


class TestPlaybookGuardrailsAndFrontendIntegrity(unittest.TestCase):
    def test_exact_four_flat_finish_names_everywhere(self):
        exact_finishes = [
            "French Quarter Alabaster",
            "Smoked Industrial Concrete",
            "Garden District Terracotta",
            "Warm Linen Wetroom Finish",
        ]
        contact_js = (REPO_ROOT / "frontend/src/lib/contact.js").read_text(encoding="utf-8")
        for fname in exact_finishes:
            self.assertIn(fname, contact_js)
            self.assertIn(fname, chat_service.SYSTEM_PROMPT)

        for rel in (
            "frontend/src/pages/FinishesPage.js",
            "frontend/src/pages/HomePage.js",
            "frontend/src/components/PricingCalculator.js",
            "frontend/src/pages/ContractorsPage.js",
            "frontend/src/pages/BookPage.js",
        ):
            content = (REPO_ROOT / rel).read_text(encoding="utf-8")
            self.assertIn("SIGNATURE_FINISHES", content, f"{rel} should use SIGNATURE_FINISHES")

    def test_zero_licensed_insured_river_ridge_or_commercial_pitch(self):
        frontend_src = REPO_ROOT / "frontend/src"
        forbidden_claims = re.compile(r"\b(licensed|insured)\b", re.I)

        for path in list(frontend_src.rglob("*.js")) + [
            BACKEND_DIR / "server.py",
            BACKEND_DIR / "notifications.py",
            BACKEND_DIR / "followup_service.py",
        ]:
            text = path.read_text(encoding="utf-8", errors="ignore")
            non_comment = "\n".join(
                line for line in text.splitlines()
                if not line.strip().startswith(("//", "*", "#"))
            )
            self.assertIsNone(
                forbidden_claims.search(non_comment),
                f"Forbidden licensed/insured text in {path}",
            )

        for path in frontend_src.rglob("*.js"):
            text = path.read_text(encoding="utf-8", errors="ignore")
            self.assertNotIn("river ridge", text.lower(), f"River Ridge found in {path}")

        for rel, bad_phrases in (
            ("frontend/src/lib/localServiceConfigs.js", ["Restaurant and bar interiors", "Hotel lobbies", "Larger commercial walls"]),
            ("frontend/src/lib/servicePageConfigs.js", ["Restaurant, salon, and boutique"]),
            ("backend/followup_service.py", ["5% off", "Lock in 2026 pricing"]),
            ("backend/chat_service.py", ["4–7 working days"]),
        ):
            text = (REPO_ROOT / rel).read_text(encoding="utf-8")
            for bad in bad_phrases:
                self.assertNotIn(bad, text, f"Forbidden phrase {bad!r} still in {rel}")

    def test_winter_promo_88_sqft_and_terms_and_merch_exclusion(self):
        contact_js = (REPO_ROOT / "frontend/src/lib/contact.js").read_text(encoding="utf-8")
        for expected in ("up to 88 sq ft", "$1,500", "50% deposit", "50% at completion", "~1 hour"):
            self.assertIn(expected, contact_js)

        shop_js = (REPO_ROOT / "frontend/src/pages/ShopPage.js").read_text(encoding="utf-8")
        self.assertNotIn("underfloor heating", shop_js.lower())
        self.assertNotIn("88 sq ft", shop_js.lower())

        promo_js = (REPO_ROOT / "frontend/src/components/PromoBanner.js").read_text(encoding="utf-8")
        self.assertIn('"/shop"', promo_js)
        self.assertIn("up to 88 sq ft", promo_js)

        day5 = followup_service._build_day5("Alex", "https://example.com/unsub")
        self.assertIn("up to 88 sq ft", day5["html"])
        self.assertNotIn("5% off", day5["html"])

        self.assertIn("up to 88 sq ft", chat_service.SYSTEM_PROMPT)
        self.assertIn("2 to 5 working days", chat_service.SYSTEM_PROMPT)
        self.assertIn("/contractors", chat_service.SYSTEM_PROMPT)
        self.assertIn("50% deposit", chat_service.SYSTEM_PROMPT)

    def test_modified_frontend_relative_imports_and_exports_resolve(self):
        """Static import/export verifier so missing files or typos fail fast."""
        modified_js = [
            "frontend/src/lib/leadContext.js",
            "frontend/src/lib/contact.js",
            "frontend/src/lib/homeContent.js",
            "frontend/src/lib/localServiceConfigs.js",
            "frontend/src/lib/servicePageConfigs.js",
            "frontend/src/components/PromoBanner.js",
            "frontend/src/components/TrustStrip.js",
            "frontend/src/components/Navbar.js",
            "frontend/src/components/LocalServicePage.js",
            "frontend/src/components/MaterialExplorer.js",
            "frontend/src/components/PricingCalculator.js",
            "frontend/src/components/InstantQuoteForm.js",
            "frontend/src/components/ChatWidget.js",
            "frontend/src/components/BookingPanel.js",
            "frontend/src/pages/HomePage.js",
            "frontend/src/pages/ContractorsPage.js",
            "frontend/src/pages/FinishesPage.js",
            "frontend/src/pages/FaqPage.js",
            "frontend/src/pages/AboutPage.js",
            "frontend/src/pages/BookPage.js",
        ]
        import_re = re.compile(
            r'import\s+(?:(?:\{([^}]+)\}|[\w*,\s]+)\s+from\s+)?["\'](\.\.?/[^"\']+)["\']'
        )
        for rel in modified_js:
            path = REPO_ROOT / rel
            self.assertTrue(path.exists(), f"Missing {rel}")
            text = path.read_text(encoding="utf-8")
            for m in import_re.finditer(text):
                named_raw, target = m.group(1), m.group(2)
                resolved = (path.parent / target).resolve()
                if resolved.is_dir():
                    candidates = [resolved / "index.js", resolved / "index.jsx"]
                elif resolved.suffix:
                    candidates = [resolved]
                else:
                    candidates = [
                        resolved.with_suffix(".js"),
                        resolved.with_suffix(".jsx"),
                        resolved / "index.js",
                    ]
                found = next((c for c in candidates if c.exists()), None)
                self.assertIsNotNone(found, f"Unresolved import {target!r} in {rel}")
                if named_raw and found.suffix in (".js", ".jsx"):
                    target_text = found.read_text(encoding="utf-8")
                    for raw_sym in named_raw.split(","):
                        sym = raw_sym.strip().split(" as ")[0].strip()
                        if not sym:
                            continue
                        self.assertRegex(
                            target_text,
                            rf"\bexport\s+(?:const|let|var|function|class|async\s+function)\s+{re.escape(sym)}\b|\bexport\s*\{{[^}}]*\b{re.escape(sym)}\b",
                            f"Imported symbol {sym!r} not exported from {found} (imported by {rel})",
                        )


if _HAS_FASTAPI:
    from fastapi.testclient import TestClient  # noqa: E402
    import server  # noqa: E402

    class TestFastApiEndpoints(unittest.TestCase):
        def setUp(self):
            self.client = TestClient(server.app)

        def test_quick_lead_and_booking_endpoints(self):
            captured = []
            orig = lead_webhook.forward_lead
            lead_webhook.forward_lead = lambda p: captured.append(p)
            try:
                r = self.client.post(
                    "/api/leads/quick",
                    json={
                        "name": "Dana Homeowner",
                        "email": "dana@example.com",
                        "project_type": "Microcement",
                        "finish_tone": "French Quarter Alabaster",
                        "budget": "$3,000–$5,600",
                        "project_description": "Pricing Calculator: Microcement · 160 sq ft · estimate $3,000–$5,600",
                        "source": "pricing_calculator",
                    },
                )
                self.assertEqual(r.status_code, 200, r.text)
                self.assertEqual(len(captured), 1)
                self.assertEqual(captured[0]["budget"], "$3,000–$5,600")
                self.assertIn("French Quarter Alabaster", captured[0]["notes"])
            finally:
                lead_webhook.forward_lead = orig


if __name__ == "__main__":
    unittest.main()
