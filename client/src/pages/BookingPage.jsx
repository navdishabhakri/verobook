// src/pages/BookingPage.jsx
// Multi-step patient booking flow: physician → date/time → details → confirm.

import React, { useState, useCallback } from "react";
import { api } from "../utils/api.js";
import { useAsync, useMutation } from "../hooks/useApi.js";
import { getUpcomingDates, formatTime } from "../utils/dates.js";
import { Button, Avatar, StatusBadge, Card, FormField, Alert, LoadingScreen, Spinner } from "../components/ui.jsx";

const VISIT_REASONS = [
  "Annual Physical", "Follow-up Visit", "New Symptoms", "Prescription Refill",
  "Lab Results Review", "Mental Health Check-in", "Referral", "Other",
];

const DATES = getUpcomingDates(14).filter((d) => !d.isWeekend);

// ─── Timezone-Safe Date Formatter ─────────────────────────────────────────────
// Appending T12:00:00 prevents midnight UTC rollover shifting the date back one day
const safeFormatDate = (dateStr) => {
  if (!dateStr) return "";
  return new Date(dateStr + "T12:00:00").toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
};

// ─── Step Indicator ──────────────────────────────────────────────────────────

function StepIndicator({ step }) {
  const steps = ["Physician", "Date & Time", "Your Details", "Review"];
  return (
    <div style={{ display: "flex", alignItems: "center", marginBottom: 36 }}>
      {steps.map((label, i) => {
        const idx = i + 1;
        const done = step > idx;
        const active = step === idx;
        return (
          <React.Fragment key={label}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
              <div style={{
                width: 32, height: 32, borderRadius: "50%",
                background: done ? "var(--teal)" : active ? "var(--blue)" : "var(--gray-100)",
                color: done || active ? "#fff" : "var(--gray-500)",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 13, fontWeight: 600,
                transition: "all 200ms",
                border: active ? "none" : "1.5px solid " + (done ? "var(--teal)" : "var(--gray-200)"),
              }}>
                {done ? "✓" : idx}
              </div>
              <span style={{ fontSize: 11, fontWeight: active ? 600 : 400, color: active ? "var(--blue)" : done ? "var(--teal)" : "var(--gray-500)", whiteSpace: "nowrap" }}>
                {label}
              </span>
            </div>
            {i < steps.length - 1 && (
              <div key={`${label}-connector`} style={{ flex: 1, height: 2, margin: "0 8px", marginBottom: 18, background: done ? "var(--teal)" : "var(--gray-200)", transition: "background 300ms" }} />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

// ─── Step 1: Physician Selection ─────────────────────────────────────────────

function PhysicianStep({ selected, onSelect }) {
  const { data: physicians, loading, error } = useAsync(() => api.getPhysicians());

  if (loading) return <LoadingScreen text="Loading physicians…" />;
  if (error) return <Alert type="error" message={error} />;

  return (
    <div>
      <h2 style={{ fontFamily: "var(--font-serif)", fontSize: 24, color: "var(--navy)", marginBottom: 6 }}>Choose your physician</h2>
      <p style={{ color: "var(--gray-500)", fontSize: 14, marginBottom: 24 }}>All physicians are accepting new patients.</p>
      <div style={{ display: "grid", gap: 12 }}>
        {physicians?.map((doc, i) => {
          const isSelected = selected?.id === doc.id;
          return (
            <div key={doc.id} onClick={() => onSelect(doc)} style={{
              border: isSelected ? "2px solid var(--blue)" : "1.5px solid var(--gray-200)",
              borderRadius: "var(--radius-lg)", padding: "18px 20px",
              cursor: "pointer", background: isSelected ? "var(--blue-light)" : "var(--white)",
              boxShadow: isSelected ? "0 0 0 3px rgba(26,108,246,0.1)" : "var(--shadow-sm)",
              transition: "all 150ms",
            }}>
              <div style={{ display: "flex", alignItems: "flex-start", gap: 14 }}>
                <Avatar initials={doc.avatar} size={48} index={i} />
                <div style={{ flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                    <div>
                      <p style={{ margin: 0, fontWeight: 600, fontSize: 15, color: "var(--navy)" }}>{doc.name}</p>
                      <p style={{ margin: "2px 0 8px", fontSize: 13, color: "var(--blue)", fontWeight: 500 }}>{doc.specialty}</p>
                    </div>
                    <span style={{ fontSize: 12, color: "var(--teal)", background: "var(--teal-light)", padding: "4px 12px", borderRadius: 99, fontWeight: 500 }}>
                      Accepting patients
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: 13, color: "var(--gray-500)", lineHeight: 1.6 }}>{doc.bio}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Step 2: Date & Time ──────────────────────────────────────────────────────

function DateTimeStep({ physician, selectedDate, setSelectedDate, selectedTime, setSelectedTime }) {
  // Cache-bust with Date.now() so slots always refetch fresh when date/physician changes.
  // This prevents stale availability after a booking is made elsewhere.
  const { data: slotData, loading, error } = useAsync(
    () => api.getSlots(physician.id, selectedDate),
    [physician.id, selectedDate]
  );

  // Resolve the human-readable label for the selected date (e.g. "Today", "Tomorrow", or full date)
  const selectedDateLabel = DATES.find(d => d.iso === selectedDate)?.label || safeFormatDate(selectedDate);

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 28, padding: "12px 16px", background: "var(--blue-light)", borderRadius: "var(--radius-md)", border: "1px solid var(--blue-mid)" }}>
        <Avatar initials={physician.avatar} size={38} index={0} />
        <div>
          <p style={{ margin: 0, fontWeight: 600, fontSize: 14, color: "var(--navy)" }}>{physician.name}</p>
          <p style={{ margin: 0, fontSize: 12, color: "var(--gray-500)" }}>{physician.specialty}</p>
        </div>
      </div>

      <h3 style={{ fontSize: 14, fontWeight: 600, color: "var(--gray-700)", marginBottom: 12 }}>Select a date</h3>
      <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 8, marginBottom: 28 }}>
        {DATES.map((d) => {
          const active = selectedDate === d.iso;
          return (
            <div key={d.iso} onClick={() => { setSelectedDate(d.iso); setSelectedTime(""); }} style={{
              minWidth: 62, padding: "10px 8px", borderRadius: "var(--radius-md)", textAlign: "center",
              border: active ? "2px solid var(--blue)" : "1.5px solid var(--gray-200)",
              background: active ? "var(--blue)" : "var(--white)",
              cursor: "pointer", flexShrink: 0, transition: "all 150ms",
            }}>
              <p style={{ margin: 0, fontSize: 10, fontWeight: 600, color: active ? "rgba(255,255,255,0.75)" : "var(--gray-500)", textTransform: "uppercase", letterSpacing: "0.04em" }}>{d.weekday}</p>
              <p style={{ margin: "3px 0 1px", fontSize: 20, fontWeight: 700, color: active ? "#fff" : "var(--navy)" }}>{d.day}</p>
              <p style={{ margin: 0, fontSize: 10, color: active ? "rgba(255,255,255,0.75)" : "var(--gray-500)" }}>{d.month}</p>
            </div>
          );
        })}
      </div>

      <h3 style={{ fontSize: 14, fontWeight: 600, color: "var(--gray-700)", marginBottom: 12 }}>
        Available times <span style={{ color: "var(--gray-300)", fontWeight: 400 }}>— {selectedDateLabel}</span>
      </h3>

      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: 32 }}><Spinner color="var(--blue)" /></div>
      ) : error ? (
        <Alert type="error" message={error} />
      ) : !slotData || slotData.length === 0 ? (
        <p style={{ color: "var(--gray-500)", fontSize: 13, padding: "24px 0" }}>No available slots for this date.</p>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(100px, 1fr))", gap: 8 }}>
          {slotData.map(({ time, available }) => {
            const active = selectedTime === time;
            return (
              <div key={time} onClick={() => available && setSelectedTime(time)} style={{
                padding: "10px 6px", borderRadius: "var(--radius-md)", textAlign: "center",
                fontSize: 13, fontWeight: 500,
                border: active ? "2px solid var(--blue)" : "1.5px solid var(--gray-200)",
                background: active ? "var(--blue)" : available ? "var(--white)" : "var(--gray-100)",
                color: active ? "#fff" : available ? "var(--gray-700)" : "var(--gray-300)",
                cursor: available ? "pointer" : "not-allowed",
                textDecoration: available ? "none" : "line-through",
                transition: "all 120ms",
              }}>
                {formatTime(time)}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Step 3: Patient Details ──────────────────────────────────────────────────

function DetailsStep({ form, setForm, errors }) {
  const field = (key) => ({
    value: form[key],
    onChange: (e) => {
      let val = e.target.value;
      if (key === "phone") {
        const x = val.replace(/\D/g, '').match(/(\d{0,3})(\d{0,3})(\d{0,4})/);
        val = !x[2] ? x[1] : '(' + x[1] + ') ' + x[2] + (x[3] ? '-' + x[3] : '');
      }
      setForm((f) => ({ ...f, [key]: val }));
    },
    style: errors[key] ? { borderColor: "var(--red)" } : {},
  });

  return (
    <div>
      <h2 style={{ fontFamily: "var(--font-serif)", fontSize: 24, color: "var(--navy)", marginBottom: 6 }}>Your details</h2>
      <p style={{ color: "var(--gray-500)", fontSize: 14, marginBottom: 28 }}>We'll use this to confirm your appointment.</p>

      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          <FormField label="First name" error={errors.firstName} required>
            <input placeholder="Jane" {...field("firstName")} />
          </FormField>
          <FormField label="Last name" error={errors.lastName} required>
            <input placeholder="Smith" {...field("lastName")} />
          </FormField>
        </div>
        <FormField label="Email address" error={errors.email} required>
          <input type="email" placeholder="jane@example.com" {...field("email")} />
        </FormField>
        <FormField label="Phone number" error={errors.phone} required>
          <input type="tel" placeholder="416-555-0100" {...field("phone")} />
        </FormField>
        <FormField label="Reason for visit" error={errors.reason} required>
          <select {...field("reason")}>
            <option value="">Select a reason…</option>
            {VISIT_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </FormField>
        <FormField label="Additional notes" error={errors.notes}>
          <textarea placeholder="Any symptoms, recent history, or context for your visit…" rows={3} {...field("notes")} style={{ resize: "vertical", ...field("notes").style }} />
        </FormField>
      </div>
    </div>
  );
}

// ─── Step 4: Review & Confirm ─────────────────────────────────────────────────

function ReviewStep({ physician, selectedDate, selectedTime, form }) {
  const rows = [
    ["Physician", physician.name],
    ["Specialty", physician.specialty],
    ["Date", safeFormatDate(selectedDate)],
    ["Time", formatTime(selectedTime)],
    ["Reason", form.reason],
  ];
  return (
    <div>
      <h2 style={{ fontFamily: "var(--font-serif)", fontSize: 24, color: "var(--navy)", marginBottom: 6 }}>Review your appointment</h2>
      <p style={{ color: "var(--gray-500)", fontSize: 14, marginBottom: 24 }}>Please confirm the details below before submitting.</p>

      <Card style={{ marginBottom: 16, background: "var(--blue-light)", borderColor: "var(--blue-mid)" }}>
        <p style={{ fontSize: 11, fontWeight: 600, color: "var(--blue)", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 14 }}>Appointment</p>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {rows.map(([k, v]) => (
            <div key={k} style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16 }}>
              <span style={{ fontSize: 13, color: "var(--gray-500)", flexShrink: 0 }}>{k}</span>
              <span style={{ fontSize: 13, fontWeight: 500, color: "var(--navy)", textAlign: "right" }}>{v}</span>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <p style={{ fontSize: 11, fontWeight: 600, color: "var(--gray-500)", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 14 }}>Patient</p>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {[
            ["Name", `${form.firstName} ${form.lastName}`],
            ["Email", form.email],
            ["Phone", form.phone],
          ].map(([k, v]) => (
            <div key={k} style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ fontSize: 13, color: "var(--gray-500)" }}>{k}</span>
              <span style={{ fontSize: 13, fontWeight: 500, color: "var(--navy)" }}>{v}</span>
            </div>
          ))}
        </div>
        {form.notes && (
          <div style={{ marginTop: 16, paddingTop: 14, borderTop: "1px solid var(--gray-200)" }}>
            <p style={{ fontSize: 12, color: "var(--gray-500)", marginBottom: 4 }}>Notes</p>
            <p style={{ fontSize: 13, color: "var(--gray-700)" }}>{form.notes}</p>
          </div>
        )}
      </Card>
    </div>
  );
}

// ─── Success Screen ───────────────────────────────────────────────────────────

function SuccessScreen({ booking, onBookAnother }) {
  return (
    <div style={{ textAlign: "center", padding: "40px 0" }} className="fade-up">
      <div style={{ width: 68, height: 68, borderRadius: "50%", background: "var(--teal-light)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 20px", fontSize: 28 }}>✓</div>
      <h2 style={{ fontFamily: "var(--font-serif)", fontSize: 26, color: "var(--navy)", marginBottom: 8 }}>Appointment Requested</h2>
      <p style={{ color: "var(--gray-500)", fontSize: 14, marginBottom: 4 }}>
        Your request with <strong>{booking.physician_name}</strong> is pending confirmation.
      </p>
      <p style={{ color: "var(--gray-300)", fontSize: 13, marginBottom: 32 }}>
        A confirmation will be sent to <strong>{booking.patient_email}</strong>
      </p>
      <Card style={{ maxWidth: 340, margin: "0 auto 28px", background: "var(--blue-light)", borderColor: "var(--blue-mid)" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {[
            ["Date", safeFormatDate(booking.date)],
            ["Time", formatTime(booking.time_slot)],
            ["Physician", booking.physician_name],
            ["Status", null],
          ].map(([k, v]) => (
            <div key={k} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13 }}>
              <span style={{ color: "var(--gray-500)" }}>{k}</span>
              {v ? <span style={{ fontWeight: 500, color: "var(--navy)" }}>{v}</span> : <StatusBadge status="pending" />}
            </div>
          ))}
        </div>
      </Card>
      <Button onClick={onBookAnother} variant="secondary">Book another appointment</Button>
    </div>
  );
}

// ─── Main BookingPage ─────────────────────────────────────────────────────────

export default function BookingPage({ onBookingComplete }) {
  const [step, setStep] = useState(1);
  const [physician, setPhysician] = useState(null);
  const [selectedDate, setSelectedDate] = useState(DATES[0]?.iso || "");
  const [selectedTime, setSelectedTime] = useState("");
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", phone: "", reason: "", notes: "" });
  const [formErrors, setFormErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [createdBooking, setCreatedBooking] = useState(null);

  const [createBooking, { loading: submitting }] = useMutation(api.createBooking);

  const validateStep3 = useCallback(() => {
    const errs = {};
    if (!form.firstName.trim()) errs.firstName = "Required";
    if (!form.lastName.trim()) errs.lastName = "Required";
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errs.email = "Valid email required";
    const phoneDigits = form.phone.replace(/\D/g, "");
    if (!form.phone.trim()) {
      errs.phone = "Required";
    } else if (phoneDigits.length !== 10) {
      errs.phone = "Phone number must be exactly 10 digits";
    }
    if (!form.reason) errs.reason = "Please select a reason";
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  }, [form]);

  const handleNext = useCallback(() => {
    if (step === 3 && !validateStep3()) return;
    setStep((s) => s + 1);
  }, [step, validateStep3]);

  const handleSubmit = useCallback(async () => {
    setSubmitError("");
    try {
      const result = await createBooking({
        patient_name: `${form.firstName.trim()} ${form.lastName.trim()}`,
        patient_email: form.email.trim(),
        patient_phone: form.phone.trim(),
        physician_id: physician.id,
        date: selectedDate,
        time_slot: selectedTime,
        reason: form.reason,
        notes: form.notes.trim(),
      });
      setCreatedBooking(result.data);
      if (onBookingComplete) onBookingComplete();
    } catch (err) {
      setSubmitError(err.message);
    }
  }, [form, physician, selectedDate, selectedTime, createBooking, onBookingComplete]);

  const reset = useCallback(() => {
    setStep(1); setPhysician(null); setSelectedDate(DATES[0]?.iso || "");
    setSelectedTime(""); setForm({ firstName: "", lastName: "", email: "", phone: "", reason: "", notes: "" });
    setFormErrors({}); setSubmitError(""); setCreatedBooking(null);
  }, []);

  const canProceed = () => {
    if (step === 1) return !!physician;
    if (step === 2) return selectedDate && selectedTime;
    return true;
  };

  if (createdBooking) {
    return <SuccessScreen booking={createdBooking} onBookAnother={reset} />;
  }

  return (
    <div>
      <StepIndicator step={step} />

      <div className="fade-up" key={step}>
        {step === 1 && <PhysicianStep selected={physician} onSelect={setPhysician} />}
        {step === 2 && <DateTimeStep physician={physician} selectedDate={selectedDate} setSelectedDate={setSelectedDate} selectedTime={selectedTime} setSelectedTime={setSelectedTime} />}
        {step === 3 && <DetailsStep form={form} setForm={setForm} errors={formErrors} />}
        {step === 4 && <ReviewStep physician={physician} selectedDate={selectedDate} selectedTime={selectedTime} form={form} />}
      </div>

      {submitError && <Alert type="error" message={submitError} onClose={() => setSubmitError("")} style={{ marginTop: 20 }} />}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 32, paddingTop: 24, borderTop: "1px solid var(--gray-200)" }}>
        {step > 1
          ? <Button variant="secondary" onClick={() => setStep((s) => s - 1)}>← Back</Button>
          : <div />
        }
        {step < 4
          ? <Button disabled={!canProceed()} onClick={handleNext}>Continue →</Button>
          : <Button variant="success" loading={submitting} onClick={handleSubmit}>Confirm Appointment ✓</Button>
        }
      </div>
    </div>
  );
}
