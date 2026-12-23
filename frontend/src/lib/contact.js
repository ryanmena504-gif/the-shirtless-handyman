/**
 * Single source of truth for how visitors reach Ryan.
 * Change a number, email, hours, or the offer here and every CTA follows.
 */
export const PHONE_DISPLAY = "504-264-4919";
export const PHONE_E164 = "+15042644919";
export const TEL_LINK = "tel:+15042644919";
export const EMAIL = "ryanmena@theshirtlesshandyman.com";
export const HOURS_LABEL = "Mon–Fri, 9am–5pm CT";
/** The one reply-time promise used under every quote form and the estimator. Keep it true. */
export const REPLY_PROMISE = "Goes straight to my phone. I text back the same day, Mon–Fri.";
export const SERVICE_AREA_LABEL = "New Orleans-based · serving NOLA metro + the Northshore";
export const TRAVEL_POLICY_SHORT =
  "Free travel within ~1 hour of New Orleans; beyond ~1 hour, the customer covers vehicle fuel.";
export const PAYMENT_TERMS_SHORT =
  "Free on-site estimate. 50% deposit to start, 50% at completion.";
export const TYPICAL_WINDOW_SHORT = "Typical 2 to 5 working day finish window (confirmed after site visit).";

export const HEATED_FLOORS_OFFER_SHORT =
  "Free underfloor heating (up to 88 sq ft) with any whole-bathroom renovation or whole-floor coating";
export const HEATED_FLOORS_OFFER_LONG =
  "Book a whole-bathroom renovation or a whole-floor coating and I supply and install underfloor heating up to 88 sq ft at no charge.";

/**
 * Exact four flat signature finishes (smooth architectural looks, no heavy texture).
 * Shared across FinishesPage, HomePage, PricingCalculator, ContractorsPage, and BookPage.
 */
export const SIGNATURE_FINISHES = [
  {
    id: "french-quarter-alabaster",
    name: "French Quarter Alabaster",
    category: "Flat mineral plaster",
    description: "Smooth, flat warm alabaster with subtle trowel movement and no heavy texture.",
    image: "/finishes/french-quarter-alabaster.jpg",
    swatch: "#E9E1D3",
  },
  {
    id: "smoked-industrial-concrete",
    name: "Smoked Industrial Concrete",
    category: "Flat microcement floor & wall",
    description: "Deep matte charcoal-concrete tone variation, flat sealed and waterproof.",
    image: "/finishes/smoked-industrial-concrete.jpg",
    swatch: "#4B4B49",
  },
  {
    id: "garden-district-terracotta",
    name: "Garden District Terracotta",
    category: "Flat warm earth lime finish",
    description: "Velvety, flat clay-terracotta tone on a breathable mineral lime base.",
    image: "/finishes/garden-district-terracotta.jpg",
    swatch: "#C4704F",
  },
  {
    id: "warm-linen-wetroom-finish",
    name: "Warm Linen Wetroom Finish",
    category: "Flat waterproof wetroom microcement",
    description: "Non-porous, mold-resistant flat warm linen built for curbless showers and wet rooms.",
    image: "/finishes/warm-linen-wetroom.jpg",
    swatch: "#D9CFC0",
  },
];

/**
 * Pricing copy. Rough pre-visit ballparks only — exact pricing is always
 * written after a free on-site estimate ($1,500 job minimum; most projects
 * land between $3,000 and $10,000, with no upper ceiling on larger homes).
 */
export const MINIMUM_JOB_SIZE = "$1,500";
export const PRICING_HEADLINE = "Most residential projects land between $3,000 and $10,000.";
export const PRICING_SUBHEAD =
  "Rough pre-visit ballparks ($1,500 minimum, no upper ceiling). Exact pricing is always written after a free on-site estimate — 50% deposit to start, 50% at completion.";
export const PRICE_SHOWER = "Starting around $3,000";
export const PRICE_FULL_BATH = "Starting around $6,000";
export const PRICE_FULL_BATH_RANGE =
  "Rough ballpark: most full bathrooms land between $6,000 and $10,000 (larger custom builds quoted per visit).";
export const PRICE_WALLS = "Starting around $3,000";
export const PRICING_SUMMARY =
  "Rough pre-visit ballparks ($1,500 minimum job size, no upper ceiling): most residential projects land between $3,000 and $10,000, and exact pricing is always written after a free on-site estimate. Shower floor redos run roughly $1,500–$3,000. Seamless showers start around $3,000. Full seamless bathrooms (walls, floor, and shower in one continuous shell) start around $6,000 (most $6,000–$10,000) and include free underfloor heating up to 88 sq ft. Venetian plaster and feature walls start around $3,000. Payment terms are 50% deposit upfront and 50% at completion. Free travel within ~1 hour of New Orleans (customer covers vehicle fuel beyond).";

/** Build an sms: link with a prefilled message (works on iOS + Android). */
export const smsLink = (body = "Hey Ryan, I'm interested in a seamless surface project.") =>
  `sms:+15042644919?&body=${encodeURIComponent(body)}`;

export const mailtoLink = (subject, body) =>
  `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

/** Project types shown in the quick quote form (value is sent as project_type). */
export const PROJECT_TYPES = [
  "Seamless shower",
  "Full bathroom transformation",
  "Floor coating",
  "Venetian plaster / walls",
  "Countertops / vanity",
  "Something else",
];

/**
 * Scroll to the nearest quote form on the current page. Returns false if the
 * page has none (callers then navigate to "/#quote").
 */
export const scrollToQuoteForm = () => {
  if (typeof document === "undefined") return false;
  const el = document.getElementById("quote") || document.querySelector("[data-quote-form]");
  if (!el) return false;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  setTimeout(() => el.querySelector("input")?.focus({ preventScroll: true }), 450);
  return true;
};
