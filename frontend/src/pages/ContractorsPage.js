import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import { Navbar } from "../components/Navbar";
import { SeoHead } from "../components/SeoHead";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import {
  CheckCircle,
  MessageCircle,
  Phone,
  Calendar,
  ArrowRight,
  Copy,
  Check,
  Layers,
  Clock,
  Flame,
  Palette,
  Mail,
} from "lucide-react";
import { API } from "../lib/apiBase";
import {
  PHONE_DISPLAY,
  TEL_LINK,
  SIGNATURE_FINISHES,
  HEATED_FLOORS_OFFER_SHORT,
  TRAVEL_POLICY_SHORT,
  PAYMENT_TERMS_SHORT,
  smsLink,
  mailtoLink,
} from "../lib/contact";
import { buildBookUrl, saveLeadContext } from "../lib/leadContext";
import { trackEvent, identifyLead } from "../lib/tracking";
import { tagLeadSource } from "../utils/leadSource";

const PAGE_URL = "https://www.theshirtlesshandyman.com/contractors";
const SMS_LINK = smsLink(
  "Hey Ryan, I'm a residential GC / designer interested in physical sample boards or subbing a seamless surface project."
);

const FORWARD_SUMMARY = `Seamless Surface Subbing — Ryan Mena (The Shirtless Handyman, New Orleans-based)
• Residential only: showers, full bathrooms, continuous floors, Venetian plaster & feature walls
• Typical 2 to 5 working day finish windows (confirmed per job after site walk)
• Can go seamless over sound existing tile after base & waterproofing inspection
• 4 flat finishes (no heavy texture): French Quarter Alabaster, Smoked Industrial Concrete, Garden District Terracotta, Warm Linen Wetroom Finish
• Physical sample boards dropped off in person | $1,500 min, typical $3k–$10k rough ballpark (exact written quote after free on-site walkthrough) | 50% deposit / 50% at completion
• Call/text Ryan: 504-264-4919 | Book site walk: https://www.theshirtlesshandyman.com/book | Trade sheet: https://www.theshirtlesshandyman.com/contractors`;

const TRADE_ROLES = [
  "Residential GC",
  "Custom Home Builder",
  "Remodeler",
  "Interior Designer",
  "Architect",
  "Residential Property Manager",
];

const REQUEST_TYPES = [
  { id: "sample_dropoff", label: "Physical sample board drop-off" },
  { id: "site_walk", label: "On-site residential walkthrough" },
  { id: "subbing_quote", label: "Subbing ballpark for active job" },
];

const VALUE_POINTS = [
  {
    title: "Typical 2 to 5 working day finish windows",
    desc: "In and out cleanly so the surface finish does not bottleneck the rest of your residential build schedule. Exact timing is confirmed per job after the site walk.",
  },
  {
    title: "Seamless over sound tile after base inspection",
    desc: "I inspect existing tile, backer, pan, and drain first. Sound substrates can often be overlaid with minimal demo; anything failing gets flagged and rebuilt properly.",
  },
  {
    title: "Physical sample boards dropped off in person",
    desc: "Show your homeowner real hand-troweled boards in the four flat finishes before they approve the selection — no guesswork off a phone screen.",
  },
  {
    title: "One craftsman — zero subs, zero runaround",
    desc: "Orleans Parish-based and owner-installed start to finish. Your client stays your client; I handle the waterproofing and seamless finish cleanly.",
  },
];

const STATS = [
  { metric: "2–5 days", label: "Typical residential finish window (confirmed per job)" },
  { metric: "$1,500+", label: "Minimum job size · typical $3k–$10k rough ballpark, no upper ceiling" },
  { metric: "50 / 50", label: "50% deposit to start, 50% due at completion" },
  { metric: "0 grout", label: "One continuous waterproof shell — built for NOLA humidity" },
];

export default function ContractorsPage() {
  const navigate = useNavigate();
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  // Sample board / B2B intake form state
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState(TRADE_ROLES[0]);
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [zipCode, setZipCode] = useState("");
  const [requestType, setRequestType] = useState("sample_dropoff");
  const [selectedFinishes, setSelectedFinishes] = useState([
    "French Quarter Alabaster",
    "Warm Linen Wetroom Finish",
  ]);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [failed, setFailed] = useState(false);

  const toggleFinish = (finishName) => {
    setSelectedFinishes((prev) =>
      prev.includes(finishName)
        ? prev.filter((f) => f !== finishName)
        : [...prev, finishName]
    );
  };

  const copyText = async (text, setter, label) => {
    try {
      await navigator.clipboard.writeText(text);
      setter(true);
      toast.success(`${label} copied — ready to forward.`);
      setTimeout(() => setter(false), 2500);
    } catch {
      toast.error("Copy blocked by browser — highlight and copy manually.");
    }
  };

  const selectedRequestLabel =
    REQUEST_TYPES.find((r) => r.id === requestType)?.label || "Trade inquiry";

  const buildNotesSummary = () => {
    const parts = [
      `Trade role: ${role}`,
      company.trim() ? `Company: ${company.trim()}` : "",
      `Request: ${selectedRequestLabel}`,
      selectedFinishes.length ? `Sample finishes: ${selectedFinishes.join(", ")}` : "",
      notes.trim() ? `Job details: ${notes.trim()}` : "",
    ].filter(Boolean);
    return parts.join(" | ");
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!name.trim() || (!phone.trim() && !email.trim())) {
      toast.error("Add your name plus a phone number or email so Ryan can coordinate drop-off.");
      return;
    }
    if (phone.trim() && phone.replace(/\D/g, "").length < 10) {
      toast.error("Double-check that phone number — need all 10 digits.");
      return;
    }

    setSubmitting(true);
    setFailed(false);
    const fullNotes = buildNotesSummary();
    const rawSource =
      requestType === "sample_dropoff" ? "contractors_sample_board" : "contractors_intake";
    const taggedSource = tagLeadSource(rawSource);
    const projectTypeLabel = `Residential B2B — ${selectedRequestLabel}`;
    const primaryFinish = selectedFinishes[0] || "";

    saveLeadContext({
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
      zipCode: zipCode.trim(),
      company: company.trim(),
      role,
      projectType: projectTypeLabel,
      finishTone: primaryFinish,
      appointmentType: "sample_dropoff",
      notes: fullNotes,
      source: rawSource,
    });

    try {
      await axios.post(
        `${API}/leads/quick`,
        {
          name: company.trim() ? `${name.trim()} (${company.trim()})` : name.trim(),
          phone: phone.trim(),
          email: email.trim(),
          zip_code: zipCode.trim(),
          project_type: projectTypeLabel,
          project_description: fullNotes,
          notes: fullNotes,
          finish_tone: selectedFinishes.join(", "),
          source: taggedSource,
        },
        { timeout: 15000 }
      );
      trackEvent("contractor_intake_submitted", {
        source: taggedSource,
        request_type: requestType,
        role,
      });
      identifyLead({
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
        project_type: projectTypeLabel,
        source: taggedSource,
      });
      try {
        sessionStorage.setItem("lead_submitted_this_session", "1");
      } catch {
        /* ignore */
      }
      setSubmitted(true);
      toast.success("Request sent — Ryan will reach out to schedule drop-off or a site walk.");
    } catch {
      trackEvent("contractor_intake_failed", { source: taggedSource });
      setFailed(true);
    } finally {
      setSubmitting(false);
    }
  };

  const bookWalkUrl = buildBookUrl({
    appointmentType: "sample_dropoff",
    projectType: `Residential B2B — ${selectedRequestLabel}`,
    finishTone: selectedFinishes[0] || "",
    zipCode: zipCode.trim(),
    notes: buildNotesSummary(),
    source: "contractors_page",
  });

  const fallbackBody = `Hi Ryan, ${selectedRequestLabel}.\nName: ${name.trim()}${
    company.trim() ? `\nCompany: ${company.trim()} (${role})` : `\nRole: ${role}`
  }${phone.trim() ? `\nPhone: ${phone.trim()}` : ""}${
    email.trim() ? `\nEmail: ${email.trim()}` : ""
  }${zipCode.trim() ? `\nArea/ZIP: ${zipCode.trim()}` : ""}${
    selectedFinishes.length ? `\nFinishes: ${selectedFinishes.join(", ")}` : ""
  }${notes.trim() ? `\nNotes: ${notes.trim()}` : ""}`;

  return (
    <>
      <SeoHead
        title="For Residential GCs, Builders & Designers — Seamless Surface Subbing | The Shirtless Handyman"
        description="Easy-to-forward trade sheet for New Orleans residential GCs, custom home builders, remodelers, interior designers, architects, and residential property managers. Typical 2 to 5 day microcement & plaster windows, over-sound-tile capability, and physical sample board drop-off."
        canonical={PAGE_URL}
      />

      <div className="min-h-screen bg-[#0E0E0E] text-white" data-testid="contractors-page">
        <Navbar />

        {/* Hero */}
        <section className="pt-28 md:pt-32 pb-12 px-6 md:px-12">
          <div className="max-w-6xl mx-auto">
            <p className="text-[11px] uppercase tracking-[0.22em] font-bold text-[#D97757] mb-4">
              Residential Trade Partner Sheet · New Orleans-Based
            </p>
            <h1
              className="text-4xl sm:text-5xl lg:text-6xl font-light tracking-tight leading-[1.05] mb-6 max-w-4xl"
              style={{ fontFamily: "'Fraunces', serif" }}
              data-testid="contractors-h1"
            >
              Seamless residential finishes —<br />
              <span className="italic text-[#D97757]">built to drop right into your schedule.</span>
            </h1>
            <p className="text-base md:text-lg text-white/75 max-w-3xl leading-relaxed mb-4">
              Built for <strong className="text-white font-medium">residential GCs, custom home builders, remodelers, interior designers, architects, and residential property managers</strong> across Greater New Orleans and the Northshore. You run the job; I handle the waterproofing and seamless surface install in a typical <strong className="text-white font-medium">2 to 5 working day</strong> window.
            </p>
            <p className="text-sm text-white/55 max-w-3xl leading-relaxed mb-8">
              Currently focused exclusively on <strong className="text-white/80 font-medium">residential projects</strong> (single-family homes, custom builds, remodels, and residential turnovers). Orleans Parish-based — free travel within ~1 hour of New Orleans; customer covers vehicle fuel beyond.
            </p>

            {/* Primary Action + Easy-to-Forward Bar */}
            <div className="flex flex-wrap gap-3 mb-6">
              <Button
                asChild
                className="h-12 px-7 rounded-full bg-[#D97757] text-white text-sm font-semibold hover:bg-[#C56545]"
              >
                <Link
                  to={bookWalkUrl}
                  onClick={() =>
                    saveLeadContext({
                      appointmentType: "sample_dropoff",
                      projectType: "Residential GC / Designer Site Walk",
                      source: "contractors_hero",
                    })
                  }
                  data-testid="contractors-book-walk-btn"
                >
                  <Calendar className="w-4 h-4 mr-2" />
                  Book a site walk or sample drop-off
                </Link>
              </Button>
              <a href={SMS_LINK} data-testid="contractors-page-text-btn">
                <Button
                  variant="outline"
                  className="h-12 px-6 rounded-full border-white/25 text-white hover:bg-white/10 text-sm font-medium"
                >
                  <MessageCircle className="w-4 h-4 mr-2" />
                  Text {PHONE_DISPLAY}
                </Button>
              </a>
              <a href={TEL_LINK} data-testid="contractors-page-call-btn">
                <Button
                  variant="outline"
                  className="h-12 px-6 rounded-full border-white/25 text-white hover:bg-white/10 text-sm font-medium"
                >
                  <Phone className="w-4 h-4 mr-2" />
                  Call {PHONE_DISPLAY}
                </Button>
              </a>
              <a
                href="#sample-boards"
                className="inline-flex items-center gap-2 h-12 px-6 rounded-full bg-white text-[#0E0E0E] hover:bg-white/90 text-sm font-semibold transition-colors"
                data-testid="contractors-jump-samples-btn"
              >
                <Palette className="w-4 h-4" />
                Request physical sample boards
              </a>
            </div>

            {/* Forward-to-a-GC helper */}
            <div
              className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 max-w-3xl"
              data-testid="contractors-forward-bar"
            >
              <div>
                <p className="text-xs font-semibold text-white">
                  Architect or designer forwarding this to a GC or client?
                </p>
                <p className="text-xs text-white/55">
                  Copy the clean page link or a 6-bullet spec summary ready for email or text.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => copyText(PAGE_URL, setCopiedLink, "Page link")}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-white/10 hover:bg-white/15 text-xs font-medium text-white transition-colors"
                  data-testid="contractors-copy-link-btn"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5 text-[#4ADE80]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedLink ? "Copied link" : "Copy link"}
                </button>
                <button
                  type="button"
                  onClick={() => copyText(FORWARD_SUMMARY, setCopiedSummary, "Spec summary")}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-[#D97757]/20 hover:bg-[#D97757]/30 border border-[#D97757]/40 text-xs font-medium text-white transition-colors"
                  data-testid="contractors-copy-summary-btn"
                >
                  {copiedSummary ? <Check className="w-3.5 h-3.5 text-[#4ADE80]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedSummary ? "Copied summary" : "Copy spec summary"}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Standing Winter Offer Banner */}
        <section className="px-6 md:px-12 pb-8">
          <div className="max-w-6xl mx-auto rounded-2xl bg-[#D97757]/15 border border-[#D97757]/40 px-5 py-4 flex items-start gap-3">
            <Flame className="w-5 h-5 text-[#D97757] shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-sm text-white/90 leading-relaxed">
              <strong className="text-white">Standing winter value-add for your clients:</strong>{" "}
              {HEATED_FLOORS_OFFER_SHORT}. Mention it during the site walk so we plan the electrical rough-in together.
            </p>
          </div>
        </section>

        {/* Value props + stats */}
        <section className="py-12 px-6 md:px-12 border-t border-white/10">
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-14 items-start">
            <div className="space-y-6">
              <p className="text-[11px] uppercase tracking-[0.22em] font-bold text-[#D97757]">
                How the subbing workflow runs
              </p>
              {VALUE_POINTS.map((v) => (
                <div key={v.title} className="flex items-start gap-3">
                  <CheckCircle className="w-5 h-5 text-[#D97757] flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-base font-semibold text-white">{v.title}</p>
                    <p className="text-sm text-white/60 leading-relaxed mt-0.5">{v.desc}</p>
                  </div>
                </div>
              ))}

              <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-5 space-y-2 text-xs text-white/65 leading-relaxed">
                <p className="text-white font-semibold text-sm flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#D97757]" />
                  Substrate &amp; over-tile inspection protocol
                </p>
                <p>
                  Every shower or floor starts with an in-person base inspection: existing tile bond, backer board, slope, pan, and drain. When existing tile is sound, seamless microcement can often go directly over it with minimal demo. If a pan or wall is soft, I flag it upfront and we rebuild it right before finish coats go on.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <p className="text-[11px] uppercase tracking-[0.22em] font-bold text-[#D97757] mb-2">
                Straight terms (no guesswork)
              </p>
              {STATS.map((s) => (
                <div
                  key={s.label}
                  className="bg-white/5 border border-white/10 rounded-2xl p-5 flex items-center gap-6"
                >
                  <p
                    className="text-3xl md:text-4xl font-light text-[#D97757] min-w-[115px]"
                    style={{ fontFamily: "'Fraunces', serif" }}
                  >
                    {s.metric}
                  </p>
                  <p className="text-sm text-white/65 leading-snug">{s.label}</p>
                </div>
              ))}
              <p className="text-xs text-white/45 leading-relaxed pt-1">
                All numbers are rough pre-visit ballparks only — exact written scope and pricing follow a free on-site estimate. {PAYMENT_TERMS_SHORT} {TRAVEL_POLICY_SHORT}
              </p>
            </div>
          </div>
        </section>

        {/* Exact 4 Flat Finishes Available on Physical Sample Boards */}
        <section className="py-14 px-6 md:px-12 border-t border-white/10" data-testid="contractors-finishes-section">
          <div className="max-w-6xl mx-auto">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
              <div>
                <p className="text-[11px] uppercase tracking-[0.22em] font-bold text-[#D97757] mb-2">
                  Physical Sample Boards
                </p>
                <h2
                  className="text-3xl md:text-4xl font-light tracking-tight"
                  style={{ fontFamily: "'Fraunces', serif" }}
                >
                  Four flat architectural finishes — ready to show your client.
                </h2>
              </div>
              <p className="text-xs text-white/55 max-w-sm">
                Smooth, flat trowel finishes with no heavy texture. Custom tints mixed on site for designer specs.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {SIGNATURE_FINISHES.map((f) => (
                <div
                  key={f.id}
                  className="rounded-2xl overflow-hidden bg-white/[0.04] border border-white/10 flex flex-col"
                  data-testid={`contractors-finish-${f.id}`}
                >
                  <div className="aspect-[4/3] overflow-hidden">
                    <img
                      src={f.image}
                      alt={`${f.name} — ${f.description}`}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-4 flex flex-col flex-1">
                    <p className="text-[10px] uppercase tracking-[0.18em] text-white/45 mb-1">
                      {f.category}
                    </p>
                    <h3 className="text-base font-semibold text-white flex items-center gap-2 mb-1.5">
                      <span
                        className="inline-block w-3.5 h-3.5 rounded-full border border-white/25 shrink-0"
                        style={{ backgroundColor: f.swatch }}
                        aria-hidden="true"
                      />
                      {f.name}
                    </h3>
                    <p className="text-xs text-white/60 leading-relaxed flex-1">{f.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Physical Sample Board Drop-Off & Trade Intake Form */}
        <section
          id="sample-boards"
          className="py-16 px-6 md:px-12 border-t border-white/10 bg-[#141414]"
          data-testid="contractors-intake-section"
        >
          <div className="max-w-4xl mx-auto">
            <div className="mb-8">
              <p className="text-[11px] uppercase tracking-[0.22em] font-bold text-[#D97757] mb-2">
                Sample Boards &amp; Site Walks
              </p>
              <h2
                className="text-3xl md:text-4xl font-light tracking-tight mb-3"
                style={{ fontFamily: "'Fraunces', serif" }}
              >
                Request physical sample boards or a residential job walk.
              </h2>
              <p className="text-sm md:text-base text-white/60 max-w-2xl">
                Drop your details below — goes straight to Ryan&apos;s phone and pipeline. Same-day reply Mon–Fri, or pick a slot directly on the calendar right after.
              </p>
            </div>

            {submitted ? (
              <div
                className="rounded-3xl bg-[#1A3C34]/40 border border-[#D97757]/40 p-7 md:p-9 space-y-5"
                data-testid="contractors-intake-success"
              >
                <div className="flex items-start gap-4">
                  <div className="w-11 h-11 rounded-full bg-[#D97757] flex items-center justify-center shrink-0">
                    <Check className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-[0.2em] font-bold text-[#D97757] mb-1">
                      Received
                    </p>
                    <h3
                      className="text-2xl font-light text-white mb-2"
                      style={{ fontFamily: "'Fraunces', serif" }}
                    >
                      Got it, {name.trim().split(" ")[0]}. Ryan has your trade request.
                    </h3>
                    <p className="text-sm text-white/70 leading-relaxed">
                      {selectedRequestLabel}
                      {selectedFinishes.length ? ` · ${selectedFinishes.join(", ")}` : ""}
                      {zipCode.trim() ? ` · ${zipCode.trim()}` : ""}. Expect a direct reply same day Mon–Fri.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-3 pt-2">
                  <Button
                    asChild
                    className="h-11 px-6 rounded-full bg-[#D97757] hover:bg-[#C56545] text-white font-semibold"
                  >
                    <Link to={bookWalkUrl} data-testid="contractors-success-book-btn">
                      <Calendar className="w-4 h-4 mr-2" />
                      Pick a drop-off or walk time on /book
                    </Link>
                  </Button>
                  <a href={TEL_LINK}>
                    <Button
                      variant="outline"
                      className="h-11 px-6 rounded-full border-white/25 text-white hover:bg-white/10"
                    >
                      <Phone className="w-4 h-4 mr-2" />
                      Call {PHONE_DISPLAY}
                    </Button>
                  </a>
                </div>
              </div>
            ) : failed ? (
              <div
                className="rounded-3xl bg-white/5 border border-[#D97757]/40 p-7 space-y-4"
                data-testid="contractors-intake-fallback"
                role="alert"
              >
                <p className="text-base font-semibold text-white">
                  Form connection hiccuped — one tap sends your exact request straight to Ryan.
                </p>
                <p className="text-sm text-white/65">
                  Your company, finishes, and notes are already pre-filled below.
                </p>
                <div className="flex flex-wrap gap-3">
                  <a
                    href={smsLink(fallbackBody)}
                    className="inline-flex items-center gap-2 h-11 px-6 rounded-full bg-[#D97757] hover:bg-[#C56545] text-white text-sm font-semibold"
                    data-testid="contractors-fallback-sms"
                  >
                    <MessageCircle className="w-4 h-4" /> Text request to {PHONE_DISPLAY}
                  </a>
                  <a
                    href={mailtoLink(`Trade sample board / site walk — ${company || name}`, fallbackBody)}
                    className="inline-flex items-center gap-2 h-11 px-6 rounded-full border border-white/25 text-white hover:bg-white/10 text-sm font-medium"
                    data-testid="contractors-fallback-email"
                  >
                    <Mail className="w-4 h-4" /> Email request
                  </a>
                  <button
                    type="button"
                    onClick={() => setFailed(false)}
                    className="text-xs text-white/60 underline underline-offset-2 px-2"
                  >
                    Try form again
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                className="rounded-3xl bg-[#0E0E0E] border border-white/10 p-6 md:p-8 space-y-5"
                data-testid="contractors-intake-form"
              >
                {/* Request type pills */}
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.2em] font-bold text-[#D97757] mb-2.5">
                    1. What do you need?
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {REQUEST_TYPES.map((rt) => (
                      <button
                        key={rt.id}
                        type="button"
                        onClick={() => setRequestType(rt.id)}
                        className={`text-left px-4 py-3 rounded-xl border text-sm font-medium transition-colors ${
                          requestType === rt.id
                            ? "border-[#D97757] bg-[#D97757]/15 text-white"
                            : "border-white/15 bg-white/[0.02] text-white/70 hover:border-white/30"
                        }`}
                        data-testid={`contractors-req-${rt.id}`}
                      >
                        {rt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Finish boards multi-select */}
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.2em] font-bold text-[#D97757] mb-2.5">
                    2. Sample board finishes to include (optional)
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {SIGNATURE_FINISHES.map((f) => {
                      const active = selectedFinishes.includes(f.name);
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => toggleFinish(f.name)}
                          className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-left text-xs sm:text-sm transition-colors ${
                            active
                              ? "border-[#D97757] bg-[#D97757]/15 text-white font-medium"
                              : "border-white/10 bg-white/[0.02] text-white/65 hover:border-white/25"
                          }`}
                          data-testid={`contractors-sample-opt-${f.id}`}
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-white/30 shrink-0"
                            style={{ backgroundColor: f.swatch }}
                            aria-hidden="true"
                          />
                          <span className="flex-1">{f.name}</span>
                          {active && <Check className="w-3.5 h-3.5 text-[#D97757]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Contact & firm fields */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name *"
                    aria-label="Your name"
                    className="h-11 rounded-xl bg-white/5 border-white/15 text-white placeholder:text-white/40"
                    data-testid="contractors-name-input"
                  />
                  <Input
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Company or studio name"
                    aria-label="Company or studio name"
                    className="h-11 rounded-xl bg-white/5 border-white/15 text-white placeholder:text-white/40"
                    data-testid="contractors-company-input"
                  />
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    aria-label="Your role"
                    className="h-11 rounded-xl bg-[#181818] border border-white/15 px-3 text-sm text-white"
                    data-testid="contractors-role-select"
                  >
                    {TRADE_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  <Input
                    value={zipCode}
                    onChange={(e) => setZipCode(e.target.value)}
                    placeholder="Project neighborhood or ZIP"
                    aria-label="Project neighborhood or ZIP"
                    className="h-11 rounded-xl bg-white/5 border-white/15 text-white placeholder:text-white/40"
                    data-testid="contractors-zip-input"
                  />
                  <Input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Mobile phone *"
                    inputMode="tel"
                    aria-label="Mobile phone"
                    className="h-11 rounded-xl bg-white/5 border-white/15 text-white placeholder:text-white/40"
                    data-testid="contractors-phone-input"
                  />
                  <Input
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email (optional)"
                    type="email"
                    aria-label="Email"
                    className="h-11 rounded-xl bg-white/5 border-white/15 text-white placeholder:text-white/40"
                    data-testid="contractors-email-input"
                  />
                </div>

                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                  placeholder="Room scope, rough target timing, or best office/jobsite drop-off address (optional)"
                  className="w-full rounded-xl bg-white/5 border border-white/15 px-4 py-3 text-sm text-white placeholder:text-white/40 outline-none focus:border-[#D97757]/60 resize-none"
                  data-testid="contractors-notes-input"
                />

                <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                  <Button
                    type="submit"
                    disabled={submitting}
                    className="h-12 px-8 rounded-full bg-[#D97757] hover:bg-[#C56545] text-white font-semibold text-sm"
                    data-testid="contractors-intake-submit"
                  >
                    {submitting ? "Sending..." : "Send trade request"}
                    {!submitting && <ArrowRight className="w-4 h-4 ml-2" />}
                  </Button>
                  <Link
                    to={bookWalkUrl}
                    className="inline-flex items-center justify-center gap-1.5 text-sm text-white/75 hover:text-white underline underline-offset-4"
                    data-testid="contractors-direct-book-link"
                  >
                    <Clock className="w-4 h-4 text-[#D97757]" />
                    Or pick a walkthrough slot on /book right now
                  </Link>
                </div>
              </form>
            )}
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="py-16 px-6 md:px-12 border-t border-white/10">
          <div className="max-w-3xl mx-auto text-center">
            <h2
              className="text-3xl md:text-4xl font-light tracking-tight mb-4 leading-tight"
              style={{ fontFamily: "'Fraunces', serif" }}
            >
              Active residential job coming up?
            </h2>
            <p className="text-base text-white/60 mb-8">
              Text photos or plans straight to {PHONE_DISPLAY}, book a site walk on /book, or create a contractor portal login.
            </p>
            <div className="flex flex-wrap gap-3 justify-center">
              <a href={SMS_LINK}>
                <Button className="h-12 px-8 rounded-full bg-[#D97757] text-white text-sm font-medium hover:bg-[#C56545]">
                  <MessageCircle className="w-4 h-4 mr-2" />
                  Text Ryan — {PHONE_DISPLAY}
                </Button>
              </a>
              <Button
                onClick={() => navigate("/contractor/register")}
                variant="outline"
                className="h-12 px-8 rounded-full border-white/20 text-white hover:bg-white/10 text-sm font-medium"
                data-testid="contractors-page-register-btn"
              >
                Set up a contractor account
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
