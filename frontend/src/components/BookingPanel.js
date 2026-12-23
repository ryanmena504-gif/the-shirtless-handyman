import { useState } from "react";
import axios from "axios";
import { Calendar, Clock, Check, Loader2, MessageCircle } from "lucide-react";
import { API } from "../lib/apiBase";
import { PHONE_DISPLAY, smsLink } from "../lib/contact";
import { buildBookUrl, readLeadContext, saveLeadContext } from "../lib/leadContext";

const TIME_SLOTS = [
  { value: "morning",   label: "Morning",   sub: "9am – 12pm CT" },
  { value: "midday",    label: "Midday",    sub: "12pm – 2pm CT" },
  { value: "afternoon", label: "Afternoon", sub: "2pm – 5pm CT" },
];

function nextNWeekdays(n) {
  const out = [];
  const today = new Date();
  let offset = 1;
  while (out.length < n && offset < 25) {
    const d = new Date(today);
    d.setDate(today.getDate() + offset);
    offset += 1;
    // Mon–Fri working calendar
    if (d.getDay() === 0 || d.getDay() === 6) continue;
    out.push(d);
  }
  return out;
}

const fmtIso = (d) => d.toLocaleDateString("en-CA");
const fmtHuman = (d) =>
  d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

/**
 * BookingPanel — inline weekday+window+contact form rendered inside ChatWidget.
 * Carries chatContext + saved leadContext into POST /api/bookings and /book.
 */
export function BookingPanel({ sessionId, chatContext = "", onBooked }) {
  const saved = readLeadContext();
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [name, setName] = useState(saved.name || "");
  const [phone, setPhone] = useState(saved.phone || "");
  const [email, setEmail] = useState(saved.email || "");
  const [zipCode, setZipCode] = useState(saved.zipCode || "");
  const [notes, setNotes] = useState(saved.notes || chatContext || "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [failed, setFailed] = useState(false);
  const [success, setSuccess] = useState(false);

  const days = nextNWeekdays(8);
  const fullCalendarHref = buildBookUrl({
    appointmentType: "walkthrough",
    projectType: saved.projectType || "",
    finishTone: saved.finishTone || "",
    estimateRange: saved.estimateRange || "",
    zipCode: zipCode.trim(),
    notes: notes.trim() || chatContext,
    source: "chat_widget",
  });

  const submit = async (e) => {
    e?.preventDefault();
    setError("");
    setFailed(false);
    if (!name.trim() || !phone.trim() || !date || !time) {
      setError("Pick a weekday, time window, and add your name + phone.");
      return;
    }
    if (phone.replace(/\D/g, "").length < 10) {
      setError("Double-check that phone number — need all 10 digits.");
      return;
    }
    setSubmitting(true);
    saveLeadContext({
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
      zipCode: zipCode.trim(),
      notes: notes.trim(),
      source: "chat_booking",
    });
    try {
      const res = await axios.post(
        `${API}/bookings`,
        {
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim(),
          preferred_date: date,
          preferred_time: time,
          project_type: saved.projectType || "Chat walkthrough request",
          finish_tone: saved.finishTone || "",
          budget: saved.estimateRange || "",
          notes: notes.trim() || chatContext,
          zip_code: zipCode.trim(),
          session_id: sessionId || "",
        },
        { timeout: 15000 }
      );
      setSuccess(true);
      onBooked?.(res.data);
    } catch (err) {
      const msg =
        err?.response?.data?.detail ||
        `Couldn't reach the server — tap below to text ${PHONE_DISPLAY}.`;
      setError(msg);
      setFailed(true);
    } finally {
      setSubmitting(false);
    }
  };

  const fallbackSmsBody = `Hey Ryan, booking from website chat:\nName: ${name.trim()}\nPhone: ${phone.trim()}\nDay/Window: ${date} (${time})${
    zipCode.trim() ? `\nZIP: ${zipCode.trim()}` : ""
  }${notes.trim() ? `\nProject: ${notes.trim()}` : ""}`;

  if (success) {
    const slotObj = TIME_SLOTS.find((t) => t.value === time);
    return (
      <div
        className="bg-[#1A3C34]/60 border border-[#D97757]/40 rounded-xl p-4 my-2"
        data-testid="chat-booking-success"
      >
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-full bg-[#D97757]/25 flex items-center justify-center flex-shrink-0">
            <Check className="w-4 h-4 text-[#D97757]" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-white mb-1">Walkthrough requested.</p>
            <p className="text-xs text-white/75 leading-relaxed">
              {date} · {slotObj ? `${slotObj.label} (${slotObj.sub})` : time}. Ryan will text {phone} same day Mon–Fri to lock in the exact hour.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="bg-white/5 border border-white/10 rounded-xl p-3 my-2 space-y-3"
      data-testid="chat-booking-panel"
    >
      <div className="flex items-center justify-between">
        <p className="text-[11px] uppercase tracking-[0.18em] font-bold text-[#D97757]">
          Book a free walkthrough
        </p>
        <a
          href={fullCalendarHref}
          onClick={() =>
            saveLeadContext({
              name: name.trim(),
              phone: phone.trim(),
              email: email.trim(),
              zipCode: zipCode.trim(),
              notes: notes.trim() || chatContext,
            })
          }
          className="text-[10px] text-white/70 hover:text-white underline underline-offset-2"
          data-testid="chat-booking-open-fullpage"
        >
          Pick exact hour on /book →
        </a>
      </div>

      <div>
        <label className="text-[10px] uppercase tracking-wider text-white/50 font-semibold flex items-center gap-1 mb-1.5">
          <Calendar className="w-3 h-3" /> Pick a weekday (Mon–Fri)
        </label>
        <div className="grid grid-cols-4 gap-1.5">
          {days.map((d) => {
            const iso = fmtIso(d);
            const selected = date === iso;
            return (
              <button
                key={iso}
                type="button"
                onClick={() => setDate(iso)}
                className={`text-[11px] px-1.5 py-2 rounded-md border transition-colors ${
                  selected
                    ? "bg-[#D97757] border-[#D97757] text-white"
                    : "bg-white/0 border-white/15 text-white/75 hover:border-[#D97757]/60"
                }`}
                data-testid={`chat-booking-day-${iso}`}
              >
                {fmtHuman(d)}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label className="text-[10px] uppercase tracking-wider text-white/50 font-semibold flex items-center gap-1 mb-1.5">
          <Clock className="w-3 h-3" /> Pick a window (CT)
        </label>
        <div className="grid grid-cols-3 gap-1.5">
          {TIME_SLOTS.map((t) => {
            const selected = time === t.value;
            return (
              <button
                key={t.value}
                type="button"
                onClick={() => setTime(t.value)}
                className={`text-[11px] px-2 py-2 rounded-md border transition-colors ${
                  selected
                    ? "bg-[#D97757] border-[#D97757] text-white"
                    : "bg-white/0 border-white/15 text-white/75 hover:border-[#D97757]/60"
                }`}
                data-testid={`chat-booking-time-${t.value}`}
              >
                <div className="font-semibold">{t.label}</div>
                <div className="text-[9px] opacity-70 mt-0.5">{t.sub}</div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your name *"
          className="w-full bg-white/5 border border-white/10 rounded-md px-3 py-2 text-sm text-white placeholder:text-white/35 outline-none focus:border-[#D97757]/60"
          data-testid="chat-booking-name"
        />
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Phone *"
          inputMode="tel"
          className="w-full bg-white/5 border border-white/10 rounded-md px-3 py-2 text-sm text-white placeholder:text-white/35 outline-none focus:border-[#D97757]/60"
          data-testid="chat-booking-phone"
        />
        <div className="grid grid-cols-2 gap-1.5">
          <input
            value={zipCode}
            onChange={(e) => setZipCode(e.target.value)}
            placeholder="ZIP / area"
            className="w-full bg-white/5 border border-white/10 rounded-md px-3 py-2 text-xs text-white placeholder:text-white/35 outline-none focus:border-[#D97757]/60"
            data-testid="chat-booking-zip"
          />
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email (optional)"
            type="email"
            className="w-full bg-white/5 border border-white/10 rounded-md px-3 py-2 text-xs text-white placeholder:text-white/35 outline-none focus:border-[#D97757]/60"
            data-testid="chat-booking-email"
          />
        </div>
      </div>

      {error && (
        <div className="space-y-1.5" data-testid="chat-booking-error">
          <p className="text-[11px] text-[#FCA5A5]">{error}</p>
          {failed && (
            <a
              href={smsLink(fallbackSmsBody)}
              className="inline-flex items-center gap-1 text-[11px] text-[#D97757] underline"
              data-testid="chat-booking-fallback-sms"
            >
              <MessageCircle className="w-3 h-3" /> Text this request to {PHONE_DISPLAY}
            </a>
          )}
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full h-10 rounded-md bg-[#D97757] hover:bg-[#C56545] disabled:bg-white/10 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2"
        data-testid="chat-booking-submit"
      >
        {submitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" /> Booking…
          </>
        ) : (
          "Confirm walkthrough request"
        )}
      </button>
    </form>
  );
}
