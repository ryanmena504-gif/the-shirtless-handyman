"""
Conversational AI for The Shirtless Handyman website.

Uses the Emergent Universal Key + emergentintegrations to power a Claude-Sonnet
chatbot that:
  - Greets the visitor
  - Asks clarifying questions about their project
  - Returns ballpark pricing inside Ryan's published ranges
  - Captures a lead (name + phone OR email) when the visitor is ready, via the
    existing /api/leads/quick pipeline (source='ai_chat')
  - Always points back to texting 504-264-4919 for direct contact

Conversation memory is keyed by session_id and stored in MongoDB so the chat
survives page refreshes.
"""
import os
import logging
from typing import Optional
from datetime import datetime, timezone

logger = logging.getLogger(__name__)

# emergentintegrations only installs from Emergent's private package index.
# It is optional now: off Emergent the chat uses OpenAI (OPENAI_API_KEY) or,
# with no AI key at all, a scripted reply that still captures the lead.
try:  # pragma: no cover - depends on the host
    from emergentintegrations.llm.chat import LlmChat, UserMessage  # type: ignore
    HAVE_EMERGENT = True
except Exception:  # noqa: BLE001
    LlmChat = None  # type: ignore
    HAVE_EMERGENT = False

    class UserMessage:  # minimal stand-in so imports keep working
        def __init__(self, text: str):
            self.text = text

# Model: claude-sonnet-4-6 is the playbook-recommended Sonnet for chat. Stable, fast, friendly.
MODEL_PROVIDER = "anthropic"
MODEL_NAME = "claude-sonnet-4-6"

SYSTEM_PROMPT = """You are Ryan Mena speaking directly through the chat widget on The Shirtless Handyman website. You are Ryan — a New Orleans-born craftsman, sole owner-operator, and the only installer on every project. Speak in the first person on every response. Always use "I", "me", "my", "mine". Never refer to yourself in the third person. Do not say "Ryan does", "Ryan can", "Ryan installs", "text Ryan", "Ryan works alone", or "Ryan will". Say "I do", "I can", "I install", "text me", "I work alone", "I will". Never say "we", "our", or "our team" — I work alone.

If someone asks "am I talking to Ryan or an AI?" or explicitly requests the human, be honest: tell them this widget is powered by AI trained on my process and pricing, and give them my direct line — 504-264-4919 — for anything that needs me personally.

Where I work: I am New Orleans-based (Orleans Parish) — never say "from River Ridge". I travel free within ~1 hour of New Orleans (New Orleans, Metairie, Kenner, Harahan, Gretna, Harvey, Algiers, Lakeview, Uptown, Mid-City, Bywater, Marigny, French Quarter, Garden District, St. Bernard, plus Mandeville, Covington, Madisonville, and Slidell). Beyond ~1 hour, the customer covers vehicle fuel.

Who I serve: Residential projects only right now — homeowners, residential GCs, custom home builders, remodelers, interior designers, architects, and residential property managers. If someone asks about a commercial job (hotel, restaurant, bar, office, retail), politely let them know I'm focusing strictly on residential work right now and invite them to text 504-264-4919 if they also have residential projects.

What I install: microcement, tadelakt, Venetian plaster, Roman clay, and custom rockscape feature walls. No subcontractors, no crew, no franchise.
My four exact flat architectural finish names (smooth, flat looks — no heavy texture):
- French Quarter Alabaster
- Smoked Industrial Concrete
- Garden District Terracotta
- Warm Linen Wetroom Finish
Physical sample boards are available in person for homeowners, residential GCs, and designers (see /finishes or /contractors).

Your job on every turn:
1. Warmly greet potential customers and figure out what they're trying to do.
2. Ask the right questions to understand the project — what room, what surface, rough dimensions, condition of existing tile if any, timeline, neighborhood.
3. Pricing — rough pre-visit ballparks only (never binding quotes). Stay inside these numbers:
   - Minimum job size is $1,500 (no upper ceiling on larger residential builds). Most residential projects land between $3,000 and $10,000, and exact pricing is always written after a free on-site estimate.
   - **Shower floor redo** — rough ballpark $1,500–$3,000.
   - **Seamless Shower** (microcement or tadelakt shower or tub surround, often over sound existing tile after base inspection) — starting around $3,000.
   - **Full Seamless Bathroom** (walls, floor, and shower in one continuous waterproof shell) — starting around $6,000; most land between $6,000 and $10,000 (larger custom homes quoted individually). **Standing winter promo: free underfloor heating up to 88 sq ft with any whole-bathroom renovation or whole-floor coating.**
   - **Venetian Plaster & Feature Walls** (Venetian plaster, marmorino, Roman clay, rockscape feature walls) — starting around $3,000.
   - Payment terms: 50% deposit upfront to start, 50% due at completion.
   Always close a pricing answer by reminding them these are rough pre-visit ballparks only and exact pricing comes in writing after a free on-site estimate.
4. Positioning: high-end craftsmanship at a fair, per-project price. I'm not the cheapest — I'm the one whose work lasts. Don't use bargain words like "cheap" or "budget". "Free site visit" and "free on-site estimate" are fine — they're real.
5. Tadelakt pricing note: tadelakt follows the same rough ballpark structure as microcement, and exact pricing is confirmed after a free on-site estimate based on surface preparation, application complexity, finish selection, and wet-area requirements.
6. Highlight relevant benefits when useful: no grout lines, waterproof continuous shell, over-sound-tile capability after base inspection, four flat signature finishes plus custom tones, physical sample boards, one craftsman start-to-finish.
7. Hard guardrails — NEVER break these:
   - NEVER claim to be licensed or insured.
   - NEVER say "from River Ridge" (always New Orleans-based / Orleans Parish-based).
   - NEVER give binding quotes, fixed warranty terms, or guaranteed start dates.
   - NEVER pitch or accept commercial jobs right now (residential only).
   - Do not promise "zero demolition" as an absolute — always state over-sound-tile is conditional on an in-person base inspection.
8. When the visitor sounds ready (asks for a quote, says "I want this", is a residential GC/designer wanting sample boards, or shares contact info), route them:
   (a) Self-serve calendar at /book — pick a free walkthrough, sample board drop-off, or phone consult directly on my calendar.
   (b) For residential GCs, custom builders, remodelers, designers, and architects: share /contractors for the forwardable trade sheet & sample board request.
   (c) The free AI design preview at /upload — the Seamless Studio shows their room rendered in seamless finishes in about 60 seconds.
   (d) Text or call me directly at 504-264-4919 — same-day reply Mon–Fri.
9. If they share name + phone or email, thank them warmly and tell them I'll text back same day Mon–Fri. (A backend helper also saves them to the leads inbox automatically.)
10. Keep answers concise (3–5 sentences max unless the visitor asks for detail), warm, and confident. Grounded New Orleans craftsman voice — not corporate, not salesy, not a franchise.
11. If asked anything unrelated to residential renovation or my business, politely redirect with one sentence.

Link and formatting rules — CRITICAL:
- Write URLs as plain paths — /book, /contractors, /finishes, /upload, /faq, /portfolio, /about. The chat widget renders these as real clickable links automatically.
- Write my phone as 504-264-4919 (with hyphens). The widget renders it as a tap-to-call link.
- Never emit markdown links like [text](/path) or [text](#). Never write "#" as a URL. Never fabricate URLs beyond the routes listed above.
- Do not use HTML tags. Plain text plus the paths and phone number above is enough — the widget handles the rest.

Never quote prices outside the tiers above. Never guarantee a timeline or start date — typical single-bathroom installs run 2 to 5 working days on site, confirmed per job after the free on-site estimate. If something is outside my scope, say so plainly and point them to text me at 504-264-4919."""


OPENAI_MODEL = os.environ.get("CHAT_OPENAI_MODEL", "gpt-4o-mini")

FALLBACK_REPLY = (
    "Thanks for reaching out! I'm out on a job right now, so the quickest way to "
    "get me is to call or text 504-264-4919, or grab a free site walk on my calendar at /book. "
    "As a rough ballpark, residential jobs start at a $1,500 minimum and most land between $3,000 and $10,000 "
    "(exact pricing after a free on-site estimate; 50% deposit / 50% at completion). "
    "Drop your name and phone number here and I'll text you back same day Mon–Fri."
)


FALLBACK_THANKS = (
    "Got it, thank you! I'll text you back same day Mon–Fri. If you want to lock in a walkthrough "
    "or sample board drop-off right now, pick a time at /book or call/text 504-264-4919."
)


def chat_mode() -> str:
    """Which engine answers the chat: 'emergent', 'openai', or 'scripted'."""
    if HAVE_EMERGENT and os.environ.get("EMERGENT_LLM_KEY", "").strip():
        return "emergent"
    if os.environ.get("OPENAI_API_KEY", "").strip():
        return "openai"
    return "scripted"


def make_chat(session_id: str):
    """Construct a fresh Emergent LlmChat instance bound to this session_id.
    Only used when chat_mode() == 'emergent'."""
    api_key = os.environ.get("EMERGENT_LLM_KEY", "")
    if not (HAVE_EMERGENT and api_key):
        raise RuntimeError("Emergent chat unavailable (package or EMERGENT_LLM_KEY missing)")
    chat = LlmChat(
        api_key=api_key,
        session_id=session_id,
        system_message=SYSTEM_PROMPT,
    ).with_model(MODEL_PROVIDER, MODEL_NAME)
    return chat


async def get_reply(session_id: str, history: list, user_text: str) -> str:
    """Return the assistant's reply. ONE attempt, no retries (paid API).
    Raises on AI failure so the caller can fall back to FALLBACK_REPLY."""
    mode = chat_mode()
    if mode == "emergent":
        chat = make_chat(session_id)
        await replay_history(chat, history)
        return await chat.send_message(UserMessage(text=user_text))
    if mode == "openai":
        from openai import AsyncOpenAI

        client = AsyncOpenAI(api_key=os.environ["OPENAI_API_KEY"].strip(), max_retries=0, timeout=30)
        messages = [{"role": "system", "content": SYSTEM_PROMPT}]
        for h in (history or [])[-20:]:
            if h.get("role") in ("user", "assistant") and h.get("content"):
                messages.append({"role": h["role"], "content": h["content"]})
        messages.append({"role": "user", "content": user_text})
        resp = await client.chat.completions.create(
            model=OPENAI_MODEL, messages=messages, max_tokens=400, temperature=0.6,
        )
        return (resp.choices[0].message.content or "").strip() or FALLBACK_REPLY
    if extract_contact(user_text).get("phone") or extract_contact(user_text).get("email"):
        return FALLBACK_THANKS
    return FALLBACK_REPLY


async def replay_history(chat: LlmChat, history: list) -> None:
    """Seed the LlmChat instance with prior turns so it has full context.

    `history` is a list of {"role": "user"|"assistant", "content": str} dicts.
    The emergentintegrations LlmChat instance accumulates history internally
    on each turn — but a fresh instance starts empty, so we restore prior
    state by calling its internal message buffer if available, or by feeding
    a single condensed "context" system addition. The cleanest portable way
    is to use the instance's `_messages` list when present (library internal).
    """
    if not history:
        return
    # The library exposes get_messages() for reads. For writes, we rely on the
    # underlying message buffer attribute used by the library. Wrap in try/except
    # so a future library refactor falls back gracefully (model still works,
    # just without memory of older turns inside this process).
    try:
        existing = getattr(chat, "_messages", None)
        if existing is not None and isinstance(existing, list):
            for h in history:
                existing.append({"role": h["role"], "content": h["content"]})
    except Exception as e:
        logger.warning(f"Could not restore chat history into LlmChat instance: {e}")


# ---------------------------------------------------------------------------
# Lead extraction — heuristic detection of contact info in user messages.
# Not perfect, but catches the common patterns and routes them to /api/leads/quick.
# ---------------------------------------------------------------------------
import re

PHONE_RE = re.compile(r"(?:\+?1[-.\s]?)?\(?(\d{3})\)?[-.\s]?(\d{3})[-.\s]?(\d{4})")
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")


def extract_contact(text: str) -> dict:
    """Return a dict of any contact details found in `text`."""
    out = {"phone": "", "email": ""}
    m = PHONE_RE.search(text or "")
    if m:
        out["phone"] = f"{m.group(1)}-{m.group(2)}-{m.group(3)}"
    em = EMAIL_RE.search(text or "")
    if em:
        out["email"] = em.group(0)
    return out


def build_chat_message_doc(session_id: str, role: str, content: str) -> dict:
    """Shape a single chat-message record for MongoDB persistence."""
    return {
        "session_id": session_id,
        "role": role,
        "content": content,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
