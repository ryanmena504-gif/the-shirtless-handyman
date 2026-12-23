import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  ArrowRight,
  Mail,
  MessageSquare,
  Sparkles,
  Calculator,
  Lock,
  Calendar,
  Flame,
  Check,
} from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { trackEvent, identifyLead } from "../lib/tracking";
import { tagLeadSource } from "../utils/leadSource";
import { API } from "../lib/apiBase";
import {
  PHONE_DISPLAY,
  REPLY_PROMISE,
  SIGNATURE_FINISHES,
  HEATED_FLOORS_OFFER_SHORT,
  PAYMENT_TERMS_SHORT,
  TRAVEL_POLICY_SHORT,
  smsLink,
  mailtoLink,
} from "../lib/contact";
import { buildBookUrl, saveLeadContext } from "../lib/leadContext";

/**
 * FINISHES — rough pre-visit ballparks only ($1,500 minimum job size,
 * typical residential range $3,000–$10,000, no upper ceiling).
 * Exact pricing is always written after a free on-site estimate.
 */
const FINISHES = [
  {
    id: "microcement",
    label: "Microcement",
    sub: "Showers, floors, walls — seamless & waterproof",
    perSqFt: [18, 35],
    floor: [1500, 3000],
    sizeMin: 20,
    sizeMax: 500,
    sizeDefault: 80,
    sizeLabel: "Square feet of finished surface",
  },
  {
    id: "tadelakt",
    label: "Tadelakt",
    sub: "Hand-burnished Moroccan lime plaster — waterproof showers & feature walls",
    perSqFt: [22, 40],
    floor: [1800, 3000],
    sizeMin: 25,
    sizeMax: 350,
    sizeDefault: 60,
    sizeLabel: "Square feet of tadelakt surface",
  },
  {
    id: "venetian",
    label: "Venetian Plaster",
    sub: "Smooth Italian lime — accent walls, dining rooms, halls, powder baths",
    perSqFt: [14, 28],
    floor: [1500, 3000],
    sizeMin: 30,
    sizeMax: 600,
    sizeDefault: 120,
    sizeLabel: "Square feet of wall to finish",
  },
  {
    id: "rockscape",
    label: "Rockscape Feature Wall",
    sub: "Sculpted stone-look residential accent wall, optional LED backlighting",
    flat: [3500, 10000],
    sizeMin: 20,
    sizeMax: 120,
    sizeDefault: 40,
    sizeLabel: "Wall size (sq ft) — informational only",
  },
  {
    id: "pool_deck",
    label: "Pool Deck & Outdoor Resurfacing",
    sub: "Microterrazzo + cocciopesto — UV-stable, slip-resistant",
    perSqFt: [7, 15],
    floor: [2200, 3000],
    sizeMin: 100,
    sizeMax: 1200,
    sizeDefault: 350,
    sizeLabel: "Pool deck / patio square footage",
  },
];

function fmt(n) {
  return `$${Math.round(n).toLocaleString()}`;
}

// Playbook floor: $1,500 hard minimum job size; typical residential range $3,000–$10,000,
// with no upper ceiling on larger custom builds ("$10,000+" quoted per site visit).
const JOB_MINIMUM = 1500;
const TYPICAL_MAX = 10000;

function calcRange(finish, sqft) {
  let low;
  let high;
  if (finish.flat) {
    [low, high] = finish.flat;
  } else {
    low = sqft * finish.perSqFt[0];
    high = sqft * finish.perSqFt[1];
    if (finish.floor) {
      low = Math.max(low, finish.floor[0]);
      high = Math.max(high, finish.floor[1]);
    }
  }
  low = Math.max(low, JOB_MINIMUM);
  high = Math.max(high, low);
  const over = high > TYPICAL_MAX;
  low = Math.min(low, TYPICAL_MAX);
  high = Math.min(high, TYPICAL_MAX);
  return [Math.round(low / 50) * 50, Math.round(high / 50) * 50, over];
}

export function PricingCalculator({ exclude = [] } = {}) {
  const finishes = useMemo(() => FINISHES.filter((f) => !exclude.includes(f.id)), [exclude]);
  const [finishId, setFinishId] = useState("microcement");
  const finish = useMemo(() => finishes.find((f) => f.id === finishId) || finishes[0], [finishes, finishId]);

  const [sqft, setSqft] = useState(finish.sizeDefault);
  const [finishTone, setFinishTone] = useState(SIGNATURE_FINISHES[0].name);

  const handleFinish = (id) => {
    setFinishId(id);
    const next = FINISHES.find((f) => f.id === id);
    if (next) setSqft(next.sizeDefault);
  };

  const [low, high, over] = useMemo(() => calcRange(finish, sqft), [finish, sqft]);
  const highLabel = `${fmt(high)}${over ? "+" : ""}`;
  const rangeText = low === high && !over ? `Around ${fmt(low)}` : `${fmt(low)}–${highLabel}`;

  // Lead capture state
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [failed, setFailed] = useState(false);

  const estimateDescription = `Pricing Calculator: ${finish.label} · ${sqft} sq ft · estimate ${rangeText}${
    finishTone ? ` · tone: ${finishTone}` : ""
  }`;

  const persistEstimateContext = () => {
    const looksLikeEmail = contact.includes("@");
    const cleaned = contact.trim();
    saveLeadContext({
      name: name.trim(),
      phone: looksLikeEmail ? "" : cleaned,
      email: looksLikeEmail ? cleaned : "",
      projectType: finish.label,
      finishTone,
      sqft: String(sqft),
      estimateRange: rangeText,
      notes: estimateDescription,
      source: "pricing_calculator",
    });
  };

  const bookWithEstimateUrl = buildBookUrl({
    appointmentType: "walkthrough",
    projectType: finish.label,
    finishTone,
    sqft: String(sqft),
    estimateRange: rangeText,
    notes: estimateDescription,
    source: "pricing_calculator",
  });

  const smsPrefilled = smsLink(
    `Hey Ryan, I priced a residential ${finish.label} project (~${sqft} sq ft, ${finishTone}, rough ballpark ${rangeText}) on your site and would like a free on-site estimate.`
  );

  const submit = async (e) => {
    e?.preventDefault?.();
    if (!name.trim() || !contact.trim()) {
      toast.error("Just your name + phone or email — that's all I need.");
      return;
    }
    const looksLikeEmail = contact.includes("@");
    const cleanedContact = contact.trim();
    if (!looksLikeEmail && cleanedContact.replace(/\D/g, "").length < 10) {
      toast.error("Double-check that phone number or enter an email address.");
      return;
    }
    setSubmitting(true);
    setFailed(false);
    persistEstimateContext();
    const taggedSource = tagLeadSource("pricing_calculator");
    try {
      await axios.post(
        `${API}/leads/quick`,
        {
          name: name.trim(),
          phone: looksLikeEmail ? "" : cleanedContact,
          email: looksLikeEmail ? cleanedContact : "",
          project_type: finish.label,
          finish_tone: finishTone,
          budget: rangeText,
          source: taggedSource,
          project_description: estimateDescription,
          notes: estimateDescription,
        },
        { timeout: 15000 }
      );
      trackEvent("pricing_calculator_lead", { finish: finish.id, finishTone, sqft, low, high });
      identifyLead({
        name: name.trim(),
        phone: looksLikeEmail ? "" : cleanedContact,
        email: looksLikeEmail ? cleanedContact : "",
        project_type: finish.label,
        source: taggedSource,
      });
      try {
        sessionStorage.setItem("lead_submitted_this_session", "1");
      } catch {
        /* ignore */
      }
      setDone(true);
      toast.success("Ballpark saved. Ryan will follow up same day Mon–Fri.");
    } catch {
      trackEvent("pricing_calculator_failed", { source: taggedSource });
      setFailed(true);
    } finally {
      setSubmitting(false);
    }
  };

  const fallbackBody = `Hi Ryan, I priced a residential project on your estimator:\nName: ${name.trim()}\nContact: ${contact.trim()}\n${estimateDescription}`;

  return (
    <section
      className="py-20 md:py-28 px-6 md:px-12 bg-[#0E0E0E] text-white relative overflow-hidden"
      data-testid="pricing-calculator-section"
      id="quote"
    >
      {/* Subtle grain texture */}
      <div
        className="absolute inset-0 opacity-[0.04] pointer-events-none"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
        }}
      />

      <div className="max-w-5xl mx-auto relative">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#D97757]/15 border border-[#D97757]/30 px-3 py-1 mb-5">
            <Calculator className="w-3.5 h-3.5 text-[#D97757]" />
            <span className="text-[10px] uppercase tracking-[0.22em] font-bold text-[#D97757]">
              Rough Pre-Visit Ballpark
            </span>
          </div>
          <h2
            className="text-3xl md:text-4xl lg:text-5xl font-light tracking-tight leading-[1.05] mb-4"
            style={{ fontFamily: "'Fraunces', serif" }}
          >
            What does a residential project <span className="italic text-[#D97757]">roughly</span> run?
          </h2>
          <p className="text-sm md:text-base text-white/60 leading-relaxed">
            Pick your system, flat finish tone, and rough square footage to see an honest pre-visit ballpark ($1,500 minimum, most jobs $3,000–$10,000, no upper ceiling). Exact pricing is always written after a free on-site estimate.
          </p>
        </div>

        <div className="bg-[#141414] rounded-3xl border border-white/10 p-6 md:p-10 grid grid-cols-1 lg:grid-cols-5 gap-8 md:gap-10">
          {/* Inputs */}
          <div className="lg:col-span-3 space-y-7">
            {/* System picker */}
            <div>
              <p className="text-[11px] uppercase tracking-[0.22em] font-bold text-[#D97757] mb-3">
                1. Pick a seamless system
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {finishes.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => handleFinish(f.id)}
                    data-testid={`calc-finish-${f.id}`}
                    className={`text-left px-4 py-3 rounded-xl border transition-colors ${
                      f.id === finishId
                        ? "bg-[#D97757]/15 border-[#D97757]/60"
                        : "bg-white/[0.02] border-white/10 hover:border-white/25"
                    }`}
                  >
                    <p className="text-sm font-medium text-white">{f.label}</p>
                    <p className="text-[11px] text-white/50 mt-0.5 leading-snug">{f.sub}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Exact 4 flat finish tones */}
            <div>
              <p className="text-[11px] uppercase tracking-[0.22em] font-bold text-[#D97757] mb-3">
                2. Pick a flat finish tone (no heavy texture)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {SIGNATURE_FINISHES.map((tone) => {
                  const selected = finishTone === tone.name;
                  return (
                    <button
                      key={tone.id}
                      type="button"
                      onClick={() => setFinishTone(tone.name)}
                      data-testid={`calc-tone-${tone.id}`}
                      className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-left transition-colors ${
                        selected
                          ? "bg-[#D97757]/15 border-[#D97757]/60 text-white"
                          : "bg-white/[0.02] border-white/10 text-white/70 hover:border-white/25"
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-white/25 shrink-0"
                        style={{ backgroundColor: tone.swatch }}
                        aria-hidden="true"
                      />
                      <span className="text-xs sm:text-sm font-medium flex-1">{tone.name}</span>
                      {selected && <Check className="w-3.5 h-3.5 text-[#D97757] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Size slider */}
            <div>
              <p className="text-[11px] uppercase tracking-[0.22em] font-bold text-[#D97757] mb-3">
                3. Rough project size
              </p>
              <div className="flex items-baseline gap-3 mb-3">
                <span className="text-3xl font-light text-white tabular-nums" style={{ fontFamily: "'Fraunces', serif" }}>
                  {sqft}
                </span>
                <span className="text-sm text-white/40">sq ft</span>
                <span className="text-xs text-white/40 ml-auto">{finish.sizeLabel}</span>
              </div>
              <input
                type="range"
                min={finish.sizeMin}
                max={finish.sizeMax}
                step={finish.sizeMax > 300 ? 10 : 5}
                value={sqft}
                onChange={(e) => setSqft(Number(e.target.value))}
                className="w-full accent-[#D97757] h-2"
                aria-label="Square footage"
                data-testid="calc-sqft-slider"
              />
              <div className="flex justify-between text-[10px] text-white/35 mt-1.5">
                <span>{finish.sizeMin} sq ft</span>
                <span>{finish.sizeMax} sq ft</span>
              </div>
            </div>
          </div>

          {/* Live price + lead capture */}
          <div className="lg:col-span-2 lg:border-l lg:border-white/10 lg:pl-10">
            <p className="text-[11px] uppercase tracking-[0.22em] font-bold text-[#D97757] mb-2">
              Rough pre-visit ballpark
            </p>

            <motion.div
              key={`${finishId}-${sqft}`}
              initial={{ opacity: 0.5, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="mb-5"
              data-testid="calc-price-range"
            >
              <p
                className="text-4xl md:text-5xl font-light leading-tight tracking-tight"
                style={{ fontFamily: "'Fraunces', serif" }}
              >
                {low === high && !over ? `Around ${fmt(low)}` : (
                  <>
                    {fmt(low)}
                    <span className="text-white/40 mx-1.5">–</span>
                    {highLabel}
                  </>
                )}
              </p>
              <p className="text-xs text-white/55 mt-2 leading-relaxed">
                Non-binding ballpark ($1,500 min; most jobs $3,000–$10,000). {PAYMENT_TERMS_SHORT}
              </p>
            </motion.div>

            <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 mb-5 space-y-2">
              <p className="text-[11px] uppercase tracking-[0.18em] font-bold text-white/70 flex items-center gap-1.5">
                <Sparkles className="w-3 h-3 text-[#D97757]" />
                What&apos;s typically included
              </p>
              <ul className="text-[12px] text-white/65 space-y-1 leading-relaxed">
                <li>· Base inspection + substrate prep &amp; primer</li>
                <li>· Wet-zone waterproofing &amp; hand-troweled coats</li>
                <li>· Flat finish in {finishTone} + protective topcoat</li>
                <li>· Typical 2 to 5 working day finish window</li>
              </ul>
              <p className="text-[11px] text-[#F2B59F] pt-1.5 border-t border-white/10 flex items-start gap-1.5">
                <Flame className="w-3.5 h-3.5 text-[#D97757] shrink-0 mt-0.5" aria-hidden="true" />
                <span>{HEATED_FLOORS_OFFER_SHORT}.</span>
              </p>
            </div>

            {done ? (
              <div
                className="rounded-2xl bg-[#1A3C34]/50 border border-[#D97757]/40 p-5 space-y-3"
                data-testid="calc-lead-success"
              >
                <p className="text-sm font-semibold text-white">
                  ✓ Ballpark saved for {name.trim().split(" ")[0]}.
                </p>
                <p className="text-xs text-white/70 leading-relaxed">
                  {finish.label} · {finishTone} · ~{sqft} sq ft · rough ballpark {rangeText}.{" "}
                  {contact.includes("@")
                    ? "Check your inbox shortly — Ryan will also follow up same day Mon–Fri."
                    : "Ryan got your estimate and will text you back same day (Mon–Fri)."}
                </p>
                <Button
                  asChild
                  className="w-full h-11 rounded-xl bg-[#D97757] hover:bg-[#C56545] text-white font-semibold text-sm"
                >
                  <Link
                    to={bookWithEstimateUrl}
                    onClick={persistEstimateContext}
                    data-testid="calc-success-book-btn"
                  >
                    <Calendar className="w-4 h-4 mr-1.5" />
                    Book your free on-site walkthrough
                  </Link>
                </Button>
                <p className="text-[11px] text-white/50 text-center">
                  Your estimate details carry right into the calendar.
                </p>
              </div>
            ) : failed ? (
              <div
                className="rounded-2xl bg-white/[0.06] border border-[#D97757]/40 p-5 space-y-3"
                data-testid="calc-lead-fallback"
                role="alert"
              >
                <p className="text-sm font-semibold text-white">
                  Form hiccuped — one tap still sends your exact ballpark to Ryan.
                </p>
                <div className="flex flex-col gap-2">
                  <a
                    href={smsLink(fallbackBody)}
                    className="inline-flex items-center justify-center gap-2 h-11 rounded-xl bg-[#D97757] hover:bg-[#C56545] text-white text-sm font-semibold"
                    data-testid="calc-fallback-sms"
                  >
                    <MessageSquare className="w-4 h-4" /> Text estimate to {PHONE_DISPLAY}
                  </a>
                  <a
                    href={mailtoLink("Residential estimate ballpark", fallbackBody)}
                    className="inline-flex items-center justify-center gap-2 h-10 rounded-xl border border-white/20 text-white/85 hover:bg-white/5 text-xs font-medium"
                    data-testid="calc-fallback-email"
                  >
                    <Mail className="w-3.5 h-3.5" /> Email it instead
                  </a>
                  <Link
                    to={bookWithEstimateUrl}
                    onClick={persistEstimateContext}
                    className="inline-flex items-center justify-center gap-1.5 text-xs text-[#D97757] underline underline-offset-2 pt-1"
                  >
                    Or pick a walkthrough time on /book →
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-2.5" data-testid="calc-lead-form">
                <p className="text-[11px] uppercase tracking-[0.18em] font-bold text-[#D97757] mb-1">
                  4. Save ballpark &amp; get an on-site quote
                </p>
                <p className="text-[11px] text-white/55 leading-relaxed -mt-0.5 mb-2 flex items-center gap-1.5">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#4ADE80] animate-pulse" />
                  {REPLY_PROMISE}
                </p>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="First name"
                  aria-label="First name"
                  className="h-11 rounded-xl bg-white/5 border-white/15 text-white placeholder:text-white/40"
                  data-testid="calc-name-input"
                />
                <Input
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="Phone or email"
                  aria-label="Phone or email"
                  className="h-11 rounded-xl bg-white/5 border-white/15 text-white placeholder:text-white/40"
                  data-testid="calc-contact-input"
                />
                <Button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-11 rounded-xl bg-[#D97757] hover:bg-[#C56545] text-white font-medium text-sm"
                  data-testid="calc-submit-btn"
                >
                  {submitting ? (
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <>
                      <Mail className="w-3.5 h-3.5 mr-1.5" /> Save &amp; send my ballpark <ArrowRight className="w-3.5 h-3.5 ml-1" />
                    </>
                  )}
                </Button>
                <Link
                  to={bookWithEstimateUrl}
                  onClick={persistEstimateContext}
                  className="flex items-center justify-center gap-1.5 w-full h-11 rounded-xl bg-white text-[#0E0E0E] hover:bg-white/90 text-sm font-semibold transition-colors"
                  data-testid="calc-book-walkthrough-btn"
                >
                  <Calendar className="w-3.5 h-3.5" /> Book free site visit with this ballpark
                </Link>
                <a
                  href={smsPrefilled}
                  className="block w-full text-center h-10 leading-[2.5rem] rounded-xl border border-white/15 text-white/80 hover:bg-white/5 text-xs font-medium"
                  data-testid="calc-text-ryan-btn"
                >
                  <MessageSquare className="w-3.5 h-3.5 inline mr-1.5 -mt-0.5" /> Or text {PHONE_DISPLAY} now
                </a>
                <p className="text-[10px] text-white/40 mt-2 flex items-center justify-center gap-1.5 text-center">
                  <Lock className="w-2.5 h-2.5 shrink-0" /> {TRAVEL_POLICY_SHORT}
                </p>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
