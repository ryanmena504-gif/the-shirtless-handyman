/**
 * leadContext — passes project / estimate / finish / contact context cleanly
 * between the instant estimator, quick quote forms, finishes gallery,
 * /contractors B2B intake, chat widget, and /book calendar.
 *
 * Uses sessionStorage (never stores secrets) plus URL query params so a
 * visitor never has to re-type their estimate or finish choice on /book.
 */

const STORAGE_KEY = "tsh_lead_context_v1";

const ALLOWED_KEYS = [
  "name",
  "phone",
  "email",
  "zipCode",
  "projectType",
  "finishTone",
  "estimateRange",
  "sqft",
  "appointmentType",
  "notes",
  "source",
  "company",
  "role",
];

function sanitize(obj) {
  if (!obj || typeof obj !== "object") return {};
  const out = {};
  for (const k of ALLOWED_KEYS) {
    const val = obj[k];
    if (val !== undefined && val !== null && String(val).trim() !== "") {
      out[k] = String(val).trim().slice(0, 400);
    }
  }
  return out;
}

export function readLeadContext() {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return sanitize(JSON.parse(raw));
  } catch {
    return {};
  }
}

export function saveLeadContext(partial) {
  if (typeof window === "undefined") return {};
  const merged = { ...readLeadContext(), ...sanitize(partial) };
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
  } catch {
    /* private mode — ignore */
  }
  return merged;
}

export function clearLeadContext() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

/** Build a /book URL with non-empty context params encoded cleanly. */
export function buildBookUrl(ctx = {}) {
  const clean = sanitize(ctx);
  const params = new URLSearchParams();
  if (clean.appointmentType) params.set("type", clean.appointmentType);
  if (clean.projectType) params.set("project", clean.projectType);
  if (clean.finishTone) params.set("finish", clean.finishTone);
  if (clean.estimateRange) params.set("estimate", clean.estimateRange);
  if (clean.sqft) params.set("sqft", clean.sqft);
  if (clean.zipCode) params.set("zip", clean.zipCode);
  if (clean.notes) params.set("notes", clean.notes);
  if (clean.source) params.set("source", clean.source);
  const qs = params.toString();
  return qs ? `/book?${qs}` : "/book";
}

/** Merge URL search params (taking priority) over saved sessionStorage context. */
export function readBookContext(search = "") {
  const stored = readLeadContext();
  const params = new URLSearchParams(search || "");
  const fromUrl = sanitize({
    appointmentType: params.get("type"),
    projectType: params.get("project"),
    finishTone: params.get("finish"),
    estimateRange: params.get("estimate"),
    sqft: params.get("sqft"),
    zipCode: params.get("zip"),
    notes: params.get("notes"),
    source: params.get("source"),
    name: params.get("name"),
    phone: params.get("phone"),
    email: params.get("email"),
  });
  return { ...stored, ...fromUrl };
}
