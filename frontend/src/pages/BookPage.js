import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import axios from "axios";
import { motion } from "framer-motion";
import {
  Clock,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MessageCircle,
  ArrowLeft,
  Phone,
  Mail,
  Sparkles,
  X,
} from "lucide-react";
import { Navbar } from "../components/Navbar";
import { SeoHead } from "../components/SeoHead";
import { API } from "../lib/apiBase";
import {
  PHONE_DISPLAY,
  TEL_LINK,
  PROJECT_TYPES,
  SIGNATURE_FINISHES,
  PAYMENT_TERMS_SHORT,
  TRAVEL_POLICY_SHORT,
  smsLink,
  mailtoLink,
} from "../lib/contact";
import { readBookContext, saveLeadContext, clearLeadContext } from "../lib/leadContext";

const VALID_APPT_TYPES = new Set(["walkthrough", "sample_dropoff", "phone", "site_prep", "project"]);

/**
 * BookPage — self-serve calendar. Three-step flow:
 *   1. Pick appointment type (prefilled from URL/session context when present)
 *   2. Pick date + time slot
 *   3. Confirm project/finish context & contact info + submit
 *
 * All availability data comes from GET /api/schedule/availability (60 days).
 * Slots the server has already reserved come back with available:false.
 */
export default function BookPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const initialCtx = useMemo(() => readBookContext(location.search), [location.search]);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [monthOffset, setMonthOffset] = useState(0);
  const [apptType, setApptType] = useState(
    initialCtx.appointmentType && VALID_APPT_TYPES.has(initialCtx.appointmentType)
      ? initialCtx.appointmentType
      : "walkthrough"
  );
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [name, setName] = useState(initialCtx.name || "");
  const [phone, setPhone] = useState(initialCtx.phone || "");
  const [email, setEmail] = useState(initialCtx.email || "");
  const [zipCode, setZipCode] = useState(initialCtx.zipCode || "");
  const [projectType, setProjectType] = useState(initialCtx.projectType || "");
  const [finishTone, setFinishTone] = useState(initialCtx.finishTone || "");
  const [estimateRange, setEstimateRange] = useState(initialCtx.estimateRange || "");
  const [notes, setNotes] = useState(initialCtx.notes || "");
  const [showPrefillBanner, setShowPrefillBanner] = useState(
    Boolean(
      initialCtx.projectType ||
        initialCtx.finishTone ||
        initialCtx.estimateRange ||
        initialCtx.appointmentType === "sample_dropoff"
    )
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [networkFailed, setNetworkFailed] = useState(false);
  const [confirmation, setConfirmation] = useState(null);

  // The API runs on a free Render instance that sleeps when idle and can take
  // up to a minute to wake. Keep trying while it wakes, then offer a retry.
  const [attempt, setAttempt] = useState(0);
  const [waking, setWaking] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setWaking(false);
    const MAX_TRIES = 8;
    const run = async () => {
      for (let i = 0; i < MAX_TRIES && alive; i++) {
        try {
          const r = await axios.get(`${API}/schedule/availability?days=60`, { timeout: 20000 });
          if (!alive) return;
          if (r.data && Array.isArray(r.data.days) && r.data.days.length) {
            setData(r.data);
            setLoading(false);
            return;
          }
        } catch {
          /* server may be waking up; try again */
        }
        if (i === 1 && alive) setWaking(true);
        await new Promise((res) => setTimeout(res, 4000));
      }
      if (alive) {
        setLoading(false);
      }
    };
    run();
    return () => {
      alive = false;
    };
  }, [attempt]);

  const monthsView = useMemo(() => {
    if (!data?.days) return [];
    const byMonth = {};
    for (const d of data.days) {
      const dt = new Date(d.date + "T00:00:00");
      const key = `${dt.getFullYear()}-${dt.getMonth()}`;
      if (!byMonth[key]) {
        byMonth[key] = {
          year: dt.getFullYear(),
          month: dt.getMonth(),
          label: dt.toLocaleDateString("en-US", { month: "long", year: "numeric" }),
          days: [],
        };
      }
      byMonth[key].days.push(d);
    }
    return Object.values(byMonth);
  }, [data]);

  const currentMonth = monthsView[monthOffset];

  const selectedDayObj = useMemo(() => {
    if (!data || !selectedDate) return null;
    return data.days.find((d) => d.date === selectedDate) || null;
  }, [data, selectedDate]);

  const handleClearPrefill = () => {
    clearLeadContext();
    setProjectType("");
    setFinishTone("");
    setEstimateRange("");
    setNotes("");
    setShowPrefillBanner(false);
  };

  const submit = async (e) => {
    e?.preventDefault();
    setError("");
    setNetworkFailed(false);
    if (!selectedSlot || !name.trim() || !phone.trim()) {
      setError("Pick a time slot and add your name + phone.");
      return;
    }
    if (phone.replace(/\D/g, "").length < 10) {
      setError("Double-check that phone number — need all 10 digits to confirm by text.");
      return;
    }

    setSubmitting(true);
    saveLeadContext({
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
      zipCode: zipCode.trim(),
      projectType: projectType.trim(),
      finishTone: finishTone.trim(),
      estimateRange: estimateRange.trim(),
      appointmentType: apptType,
      notes: notes.trim(),
    });

    try {
      const res = await axios.post(
        `${API}/bookings`,
        {
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim(),
          slot_iso: selectedSlot.iso,
          appointment_type: apptType,
          project_type: projectType.trim(),
          finish_tone: finishTone.trim(),
          budget: estimateRange.trim(),
          notes: notes.trim(),
          zip_code: zipCode.trim(),
          session_id: "",
        },
        { timeout: 15000 }
      );
      try {
        sessionStorage.setItem("lead_submitted_this_session", "1");
      } catch {
        /* ignore */
      }
      setConfirmation({
        ...res.data,
        slotLabel: `${new Date(selectedSlot.iso).toLocaleDateString("en-US", {
          weekday: "long",
          month: "long",
          day: "numeric",
        })} at ${selectedSlot.label}`,
        apptLabel:
          (data?.appointment_types || []).find((t) => t.id === apptType)?.label ||
          apptType.replace("_", " "),
        projectType: projectType.trim(),
        finishTone: finishTone.trim(),
        estimateRange: estimateRange.trim(),
        zipCode: zipCode.trim(),
      });
    } catch (err) {
      const status = err?.response?.status;
      const msg =
        err?.response?.data?.detail ||
        "Couldn't reach the calendar server right now — tap below to text your slot straight to Ryan.";
      setError(msg);
      if (status === 409) {
        try {
          const fresh = await axios.get(`${API}/schedule/availability?days=60`);
          setData(fresh.data);
          setSelectedSlot(null);
        } catch {
          /* noop */
        }
      } else {
        setNetworkFailed(true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const apptTypes = data?.appointment_types || [];

  const fallbackSmsBody = `Hi Ryan, I tried to book on /book:\nSlot: ${
    selectedSlot ? `${selectedDate} ${selectedSlot.label}` : "Flexible"
  }\nType: ${apptType}\nName: ${name.trim()}\nPhone: ${phone.trim()}${
    zipCode.trim() ? `\nArea/ZIP: ${zipCode.trim()}` : ""
  }${projectType.trim() ? `\nProject: ${projectType.trim()}` : ""}${
    finishTone.trim() ? `\nFinish: ${finishTone.trim()}` : ""
  }${estimateRange.trim() ? `\nBallpark: ${estimateRange.trim()}` : ""}${
    notes.trim() ? `\nNotes: ${notes.trim()}` : ""
  }`;

  return (
    <>
      <SeoHead
        path="/book"
        title="Book a Free Site Visit | The Shirtless Handyman — New Orleans"
        description="Pick your own time for a free residential on-site estimate, physical sample board drop-off, or phone consult with Ryan Mena. Mon–Fri, 9am–5pm CT."
        canonical="https://www.theshirtlesshandyman.com/book"
        ogImage="https://images.unsplash.com/photo-1587023705112-34a9b4fe8317?w=1200&h=630&fit=crop&fm=jpg&q=85"
        noindex={false}
      />
      <Navbar />
      <div className="min-h-screen bg-[#FAFAF9] text-foreground pt-24 pb-20">
        <div className="max-w-4xl mx-auto px-5 md:px-8">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-6"
            data-testid="book-back-link"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> back to home
          </Link>

          <p className="text-[11px] uppercase tracking-[0.22em] font-bold text-[#D97757] mb-3">
            Direct residential booking · New Orleans-based · No call center
          </p>
          <h1
            className="text-4xl md:text-5xl font-light tracking-tight leading-tight mb-3"
            style={{ fontFamily: "'Fraunces', serif" }}
            data-testid="book-page-h1"
          >
            Pick your time with Ryan.
          </h1>
          <p className="text-base md:text-lg text-muted-foreground max-w-2xl">
            Real calendar, real availability. Mon–Fri, 9am–5pm Central. Free on-site estimates and physical sample board drop-offs for residential homes, GCs, builders, and designers.
          </p>

          {/* Prefilled project / estimator context banner */}
          {showPrefillBanner && !confirmation && (
            <div
              className="mt-6 rounded-2xl bg-[#1A3C34] text-white p-4 sm:p-5 flex items-start justify-between gap-4"
              data-testid="book-prefill-banner"
            >
              <div className="flex items-start gap-3 min-w-0">
                <Sparkles className="w-4 h-4 text-[#D97757] shrink-0 mt-1" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs uppercase tracking-[0.18em] font-bold text-[#D97757] mb-1">
                    Project context carried over
                  </p>
                  <p className="text-sm text-white/90 leading-relaxed">
                    {[
                      projectType,
                      finishTone ? `Finish: ${finishTone}` : "",
                      estimateRange ? `Rough ballpark: ${estimateRange}` : "",
                    ]
                      .filter(Boolean)
                      .join(" · ") || "Physical sample board drop-off / trade walkthrough"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClearPrefill}
                className="text-white/60 hover:text-white p-1 shrink-0"
                aria-label="Clear prefilled context"
                data-testid="book-prefill-clear"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {confirmation ? (
            <ConfirmationCard
              confirmation={confirmation}
              name={name}
              phone={phone}
              email={email}
              onDone={() => navigate("/")}
            />
          ) : (
            <div className="mt-8 space-y-8">
              {/* Step 1 — Appointment type */}
              <Section step={1} title="What are we meeting about?">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5" data-testid="book-appt-type-list">
                  {apptTypes.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setApptType(t.id)}
                      className={`text-left px-4 py-3 rounded-xl border-2 transition-colors ${
                        apptType === t.id
                          ? "border-[#D97757] bg-[#D97757]/5"
                          : "border-border/40 hover:border-[#D97757]/40"
                      }`}
                      data-testid={`book-appt-type-${t.id}`}
                    >
                      <div className="text-sm font-semibold">{t.label}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">{t.duration} min · free</div>
                    </button>
                  ))}
                </div>
              </Section>

              {/* Step 2 — Date + time */}
              <Section step={2} title="Pick a day + time">
                {loading ? (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground py-8">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {waking
                      ? "Waking up Ryan\u2019s calendar. This can take up to a minute\u2026"
                      : "Loading Ryan\u2019s calendar\u2026"}
                  </div>
                ) : !currentMonth ? (
                  <div className="py-8 text-sm text-muted-foreground" data-testid="book-calendar-error">
                    <p className="mb-3">
                      Ryan&rsquo;s calendar didn&rsquo;t load. Try again, or text him and he&rsquo;ll pick a time with you directly.
                    </p>
                    <button
                      type="button"
                      onClick={() => setAttempt((n) => n + 1)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-black/20 px-4 py-2 text-foreground hover:bg-black/5 mr-3"
                      data-testid="book-retry"
                    >
                      Try again
                    </button>
                    <a href={smsLink(fallbackSmsBody)} className="underline font-medium">
                      Text {PHONE_DISPLAY}
                    </a>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between mb-3">
                      <button
                        type="button"
                        onClick={() => setMonthOffset((m) => Math.max(0, m - 1))}
                        disabled={monthOffset === 0}
                        className="w-8 h-8 rounded-full border border-border/60 flex items-center justify-center disabled:opacity-30 hover:bg-white"
                        data-testid="book-month-prev"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <div className="text-sm font-semibold" data-testid="book-month-label">
                        {currentMonth.label}
                      </div>
                      <button
                        type="button"
                        onClick={() => setMonthOffset((m) => Math.min(monthsView.length - 1, m + 1))}
                        disabled={monthOffset >= monthsView.length - 1}
                        className="w-8 h-8 rounded-full border border-border/60 flex items-center justify-center disabled:opacity-30 hover:bg-white"
                        data-testid="book-month-next"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                    <CalendarGrid
                      monthData={currentMonth}
                      selectedDate={selectedDate}
                      onSelect={(iso) => {
                        setSelectedDate(iso);
                        setSelectedSlot(null);
                      }}
                    />
                  </>
                )}

                {selectedDayObj && (
                  <div className="mt-6" data-testid="book-slot-list">
                    <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold mb-2 flex items-center gap-1.5">
                      <Clock className="w-3 h-3" />
                      Available slots on{" "}
                      {new Date(selectedDayObj.date + "T00:00:00").toLocaleDateString("en-US", {
                        weekday: "long",
                        month: "long",
                        day: "numeric",
                      })}
                    </div>
                    {selectedDayObj.slots.filter((s) => s.available).length === 0 ? (
                      <p className="text-sm text-muted-foreground py-3">No open slots on this day. Try another.</p>
                    ) : (
                      <div className="grid grid-cols-3 md:grid-cols-5 gap-2">
                        {selectedDayObj.slots.map((s) => (
                          <button
                            key={s.iso}
                            type="button"
                            disabled={!s.available}
                            onClick={() => setSelectedSlot(s)}
                            className={`text-sm py-2 rounded-lg border-2 transition-colors ${
                              selectedSlot?.iso === s.iso
                                ? "border-[#D97757] bg-[#D97757] text-white font-semibold"
                                : s.available
                                  ? "border-border/40 hover:border-[#D97757]/60"
                                  : "border-border/20 bg-muted/40 text-muted-foreground/60 line-through cursor-not-allowed"
                            }`}
                            data-testid={`book-slot-${s.iso}`}
                          >
                            {s.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </Section>

              {/* Step 3 — Contact & project details */}
              <Section step={3} title="Your details & project context">
                <form onSubmit={submit} className="space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Full name *"
                      autoComplete="name"
                      className="w-full h-11 px-4 rounded-xl border border-border/50 bg-white outline-none focus:border-[#D97757]/60 text-sm"
                      data-testid="book-name-input"
                    />
                    <input
                      value={zipCode}
                      onChange={(e) => setZipCode(e.target.value)}
                      placeholder="Neighborhood or ZIP (e.g. Lakeview / 70124)"
                      className="w-full h-11 px-4 rounded-xl border border-border/50 bg-white outline-none focus:border-[#D97757]/60 text-sm"
                      data-testid="book-zip-input"
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Mobile phone *"
                      inputMode="tel"
                      autoComplete="tel"
                      className="w-full h-11 px-4 rounded-xl border border-border/50 bg-white outline-none focus:border-[#D97757]/60 text-sm"
                      data-testid="book-phone-input"
                    />
                    <input
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Email (for confirmation)"
                      type="email"
                      autoComplete="email"
                      className="w-full h-11 px-4 rounded-xl border border-border/50 bg-white outline-none focus:border-[#D97757]/60 text-sm"
                      data-testid="book-email-input"
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <select
                      value={projectType}
                      onChange={(e) => setProjectType(e.target.value)}
                      aria-label="Project type"
                      className="w-full h-11 px-3 rounded-xl border border-border/50 bg-white outline-none focus:border-[#D97757]/60 text-sm text-foreground"
                      data-testid="book-project-type-select"
                    >
                      <option value="">Project type (optional)</option>
                      {projectType && !PROJECT_TYPES.includes(projectType) && (
                        <option value={projectType}>{projectType}</option>
                      )}
                      {PROJECT_TYPES.map((pt) => (
                        <option key={pt} value={pt}>
                          {pt}
                        </option>
                      ))}
                      <option value="Residential GC / Designer Trade Walk">
                        Residential GC / Designer Trade Walk
                      </option>
                    </select>
                    <select
                      value={finishTone}
                      onChange={(e) => setFinishTone(e.target.value)}
                      aria-label="Preferred flat finish tone"
                      className="w-full h-11 px-3 rounded-xl border border-border/50 bg-white outline-none focus:border-[#D97757]/60 text-sm text-foreground"
                      data-testid="book-finish-tone-select"
                    >
                      <option value="">Flat finish tone (optional — samples on site)</option>
                      {SIGNATURE_FINISHES.map((f) => (
                        <option key={f.id} value={f.name}>
                          {f.name}
                        </option>
                      ))}
                      <option value="Custom tone / not sure yet">Custom tone / not sure yet</option>
                    </select>
                  </div>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Anything to know before we meet? (Room details, existing tile condition, rough timing, or GC jobsite access)"
                    rows={3}
                    className="w-full px-4 py-3 rounded-xl border border-border/50 bg-white outline-none focus:border-[#D97757]/60 text-sm resize-none"
                    data-testid="book-notes-input"
                  />

                  <p className="text-xs text-muted-foreground leading-relaxed bg-[#F5F1EA] rounded-xl px-4 py-2.5">
                    Residential projects ($1,500 min; most $3,000–$10,000 rough ballpark). {PAYMENT_TERMS_SHORT} {TRAVEL_POLICY_SHORT}
                  </p>

                  {error && (
                    <div className="rounded-xl bg-red-50 border border-red-200 p-3 space-y-2" data-testid="book-error" role="alert">
                      <p className="text-sm text-red-700">{error}</p>
                      {networkFailed && (
                        <div className="flex flex-wrap gap-2">
                          <a
                            href={smsLink(fallbackSmsBody)}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-[#D97757] text-white"
                            data-testid="book-fallback-sms"
                          >
                            <MessageCircle className="w-3.5 h-3.5" /> Text this slot to {PHONE_DISPLAY}
                          </a>
                          <a
                            href={mailtoLink("Walkthrough booking request", fallbackSmsBody)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full border border-red-300 text-red-800"
                            data-testid="book-fallback-email"
                          >
                            <Mail className="w-3.5 h-3.5" /> Email request
                          </a>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="pt-2 flex flex-col md:flex-row md:items-center gap-3">
                    <button
                      type="submit"
                      disabled={submitting || !selectedSlot}
                      className="h-12 px-6 rounded-full bg-[#D97757] hover:bg-[#C56545] text-white font-semibold disabled:bg-muted-foreground/30 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-colors"
                      data-testid="book-submit"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" /> Booking…
                        </>
                      ) : selectedSlot ? (
                        <>
                          Confirm{" "}
                          {new Date(selectedSlot.iso).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                          })}{" "}
                          at {selectedSlot.label}
                        </>
                      ) : (
                        "Pick a slot to continue"
                      )}
                    </button>
                    <a
                      href={smsLink(
                        "Hey Ryan, I'm trying to book a walkthrough on /book and need a different time window."
                      )}
                      className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
                      data-testid="book-text-fallback"
                    >
                      <MessageCircle className="w-3.5 h-3.5" /> Nothing fits? Text {PHONE_DISPLAY}
                    </a>
                  </div>
                </form>
              </Section>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function Section({ step, title, children }) {
  return (
    <section className="bg-white rounded-2xl border border-border/40 p-5 md:p-7 shadow-sm">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-6 h-6 rounded-full bg-[#0E0E0E] text-white text-xs font-bold flex items-center justify-center">
          {step}
        </div>
        <h2 className="text-base md:text-lg font-semibold">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function CalendarGrid({ monthData, selectedDate, onSelect }) {
  const first = new Date(monthData.year, monthData.month, 1);
  const leadingBlanks = first.getDay();
  const daysInMonth = new Date(monthData.year, monthData.month + 1, 0).getDate();
  const daysByDate = Object.fromEntries(monthData.days.map((d) => [d.date, d]));

  const cells = [];
  for (let i = 0; i < leadingBlanks; i++) cells.push({ blank: true, key: `b${i}` });
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = new Date(monthData.year, monthData.month, d).toLocaleDateString("en-CA");
    cells.push({ blank: false, key: iso, day: d, data: daysByDate[iso] });
  }

  return (
    <div>
      <div className="grid grid-cols-7 gap-1 text-center text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-1">
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <div key={i} className="py-1">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((c) =>
          c.blank ? (
            <div key={c.key} />
          ) : (
            <button
              key={c.key}
              type="button"
              disabled={!c.data || !c.data.is_open || c.data.slots.filter((s) => s.available).length === 0}
              onClick={() => onSelect(c.key)}
              className={`aspect-square rounded-lg text-sm font-medium transition-colors ${
                selectedDate === c.key
                  ? "bg-[#D97757] text-white font-bold"
                  : c.data && c.data.is_open && c.data.slots.filter((s) => s.available).length > 0
                    ? "bg-white hover:bg-[#D97757]/10 border border-border/30 text-foreground"
                    : "text-muted-foreground/40 cursor-not-allowed"
              }`}
              data-testid={`book-day-${c.key}`}
            >
              {c.day}
            </button>
          )
        )}
      </div>
    </div>
  );
}

function ConfirmationCard({ confirmation, name, phone, email, onDone }) {
  const photoSmsHref = smsLink(
    `Hey Ryan, this is ${name.trim()} — I just booked ${confirmation?.slotLabel || "my walkthrough"}. Here's a photo of the space:`
  );
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="mt-10 bg-[#0E0E0E] text-white rounded-2xl p-8 md:p-10"
      data-testid="book-confirmation"
    >
      <div className="w-14 h-14 rounded-full bg-[#D97757] flex items-center justify-center mb-5">
        <Check className="w-6 h-6 text-white" />
      </div>
      <p className="text-[11px] uppercase tracking-[0.22em] font-bold text-[#D97757] mb-2">
        Confirmed on Ryan&rsquo;s calendar
      </p>
      <h2
        className="text-3xl md:text-4xl font-light tracking-tight mb-4"
        style={{ fontFamily: "'Fraunces', serif" }}
      >
        You&rsquo;re booked, {name.split(" ")[0]}.
      </h2>
      <div className="rounded-xl bg-white/5 border border-white/10 p-4 mb-5 space-y-1.5 text-sm">
        {confirmation?.slotLabel && (
          <p className="text-white font-semibold">{confirmation.slotLabel}</p>
        )}
        <p className="text-white/75">{confirmation?.apptLabel || confirmation?.message}</p>
        {(confirmation?.projectType || confirmation?.finishTone || confirmation?.estimateRange) && (
          <p className="text-xs text-white/60">
            {[
              confirmation.projectType,
              confirmation.finishTone ? `Finish: ${confirmation.finishTone}` : "",
              confirmation.estimateRange ? `Ballpark: ${confirmation.estimateRange}` : "",
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
        {confirmation?.zipCode && (
          <p className="text-xs text-white/55">Area / ZIP: {confirmation.zipCode}</p>
        )}
      </div>
      <p className="text-sm text-white/65 mb-7">
        Ryan will text {phone} 10–15 min before to confirm.{email ? ` A copy was sent to ${email}.` : ""}{" "}
        Want to send a couple photos ahead of time? Tap below or text {PHONE_DISPLAY}.
      </p>
      <div className="flex flex-col sm:flex-row flex-wrap gap-3">
        <a
          href={photoSmsHref}
          className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-full bg-[#D97757] hover:bg-[#C56545] text-white font-semibold text-sm"
          data-testid="book-confirmation-photo-sms"
        >
          <MessageCircle className="w-4 h-4" /> Text Ryan photos of the space
        </a>
        <a
          href={TEL_LINK}
          className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-full border border-white/25 text-white font-medium text-sm hover:bg-white/5"
        >
          <Phone className="w-4 h-4" /> Call {PHONE_DISPLAY}
        </a>
        <button
          onClick={onDone}
          className="h-11 px-6 rounded-full bg-white text-[#0E0E0E] font-semibold text-sm hover:bg-white/90"
          data-testid="book-confirmation-done"
        >
          Back to home
        </button>
      </div>
    </motion.div>
  );
}
