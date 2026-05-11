// src/pages/AdminPage.jsx
// Physician/admin dashboard for managing all bookings.

import React, { useState, useCallback, useEffect } from "react";
import { api } from "../utils/api.js";
import { useMutation } from "../hooks/useApi.js";
import { formatTime, formatDate, timeAgo } from "../utils/dates.js";
import { Button, Avatar, StatusBadge, Card, Alert, EmptyState, LoadingScreen } from "../components/ui.jsx";

// ─── Stats Bar ───────────────────────────────────────────────────────────────

function StatsBar({ stats }) {
  if (!stats) return null;
  const cards = [
    { label: "Total Bookings", value: stats.total, bg: "var(--white)", color: "var(--navy)" },
    { label: "Pending", value: stats.pending, bg: "var(--amber-light)", color: "var(--amber)" },
    { label: "Confirmed", value: stats.confirmed, bg: "var(--teal-light)", color: "var(--teal)" },
    { label: "Cancelled", value: stats.cancelled, bg: "var(--red-light)", color: "var(--red)" },
  ];
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 28 }}>
      {cards.map((c) => (
        <div
          key={c.label}
          style={{
            background: c.bg,
            border: "1px solid var(--gray-200)",
            borderRadius: "var(--radius-lg)",
            padding: "16px 20px",
            boxShadow: "var(--shadow-sm)",
          }}
        >
          <p style={{ fontSize: 12, color: "var(--gray-500)", fontWeight: 500, margin: "0 0 4px" }}>{c.label}</p>
          <p style={{ fontSize: 28, fontWeight: 700, color: c.color, margin: 0, lineHeight: 1 }}>{c.value ?? "—"}</p>
        </div>
      ))}
    </div>
  );
}

// ─── Filter Bar ──────────────────────────────────────────────────────────────

function FilterBar({ filters, setFilters, physicians }) {
  return (
    <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap" }}>
      <input
        value={filters.search}
        onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
        placeholder="Search patients, reason, email…"
        style={{ flex: "1 1 200px", minWidth: 160 }}
      />
      <select
        value={filters.status}
        onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
        style={{ width: "auto", flex: "0 0 160px" }}
      >
        <option value="">All Statuses</option>
        <option value="pending">Pending</option>
        <option value="confirmed">Confirmed</option>
        <option value="cancelled">Cancelled</option>
      </select>
      <select
        value={filters.physician_id}
        onChange={(e) => setFilters((f) => ({ ...f, physician_id: e.target.value }))}
        style={{ width: "auto", flex: "0 0 200px" }}
      >
        <option value="">All Physicians</option>
        {physicians.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
    </div>
  );
}

// ─── Booking Table ────────────────────────────────────────────────────────────

function BookingTable({ bookings, selectedId, onSelect }) {
  if (!bookings || bookings.length === 0) {
    return <EmptyState icon="📭" title="No bookings found" subtitle="Try adjusting your filters." />;
  }

  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ borderBottom: "2px solid var(--gray-200)" }}>
            {["Patient", "Physician", "Date & Time", "Reason", "Status", "Requested"].map((h) => (
              <th
                key={h}
                style={{
                  padding: "10px 14px",
                  textAlign: "left",
                  fontSize: 11,
                  fontWeight: 600,
                  color: "var(--gray-500)",
                  letterSpacing: "0.05em",
                  textTransform: "uppercase",
                  whiteSpace: "nowrap",
                }}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {bookings.map((b, i) => {
            const active = selectedId === b.id;
            const initials = b.patient_name
              .split(" ")
              .map((n) => n[0])
              .join("")
              .slice(0, 2)
              .toUpperCase();
            return (
              <tr
                key={b.id}
                onClick={() => onSelect(b)}
                style={{
                  borderBottom: i < bookings.length - 1 ? "1px solid var(--gray-200)" : "none",
                  background: active ? "var(--blue-light)" : "transparent",
                  cursor: "pointer",
                  transition: "background 100ms",
                }}
                onMouseEnter={(e) => {
                  if (!active) e.currentTarget.style.background = "var(--gray-50)";
                }}
                onMouseLeave={(e) => {
                  if (!active) e.currentTarget.style.background = "transparent";
                }}
              >
                <td style={{ padding: "13px 14px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <Avatar initials={initials} size={32} index={i % 6} />
                    <div>
                      <p style={{ margin: 0, fontSize: 13, fontWeight: 500, color: "var(--navy)" }}>{b.patient_name}</p>
                      <p style={{ margin: 0, fontSize: 11, color: "var(--gray-500)" }}>{b.patient_email}</p>
                    </div>
                  </div>
                </td>
                <td style={{ padding: "13px 14px" }}>
                  <p style={{ margin: 0, fontSize: 13, color: "var(--gray-700)" }}>{b.physician_name}</p>
                  <p style={{ margin: 0, fontSize: 11, color: "var(--gray-500)" }}>{b.physician_specialty}</p>
                </td>
                <td style={{ padding: "13px 14px" }}>
                  <p style={{ margin: 0, fontSize: 13, color: "var(--gray-700)" }}>
                    {formatDate(b.date).split(",").slice(0, 2).join(",")}
                  </p>
                  <p style={{ margin: 0, fontSize: 12, color: "var(--blue)", fontWeight: 500 }}>
                    {formatTime(b.time_slot)}
                  </p>
                </td>
                <td style={{ padding: "13px 14px", fontSize: 13, color: "var(--gray-700)", maxWidth: 160 }}>
                  <span
                    style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                  >
                    {b.reason}
                  </span>
                </td>
                <td style={{ padding: "13px 14px" }}>
                  <StatusBadge status={b.status} />
                </td>
                <td style={{ padding: "13px 14px", fontSize: 12, color: "var(--gray-500)", whiteSpace: "nowrap" }}>
                  {timeAgo(b.created_at)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ─── Detail Panel ─────────────────────────────────────────────────────────────

function DetailPanel({ booking, onClose, onStatusChange }) {
  const [updateStatus, { loading, error }] = useMutation((status) => api.updateStatus(booking.id, status));

  const [deleteBooking, { loading: deleting }] = useMutation(() => api.deleteBooking(booking.id));

  const handleStatus = useCallback(
    async (status) => {
      try {
        const result = await updateStatus(status);
        onStatusChange(result.data);
      } catch (_) {}
    },
    [updateStatus, onStatusChange],
  );

  const initials = booking.patient_name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      style={{
        background: "var(--white)",
        border: "1px solid var(--gray-200)",
        borderRadius: "var(--radius-lg)",
        padding: 20,
        boxShadow: "var(--shadow-md)",
        position: "sticky",
        top: 80,
      }}
      className="fade-up"
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
        <h3 style={{ fontSize: 15, fontWeight: 600, color: "var(--navy)", margin: 0 }}>Booking Details</h3>
        <button
          onClick={onClose}
          style={{
            background: "none",
            border: "none",
            color: "var(--gray-500)",
            fontSize: 20,
            cursor: "pointer",
            lineHeight: 1,
            padding: 2,
          }}
        >
          ×
        </button>
      </div>

      {error && <Alert type="error" message={error} style={{ marginBottom: 14 }} />}

      {/* Patient */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          padding: "12px 14px",
          background: "var(--gray-50)",
          borderRadius: "var(--radius-md)",
          marginBottom: 18,
        }}
      >
        <Avatar initials={initials} size={42} index={2} />
        <div>
          <p style={{ margin: 0, fontWeight: 600, fontSize: 14, color: "var(--navy)" }}>{booking.patient_name}</p>
          <p style={{ margin: 0, fontSize: 12, color: "var(--gray-500)" }}>{booking.patient_email}</p>
          <p style={{ margin: 0, fontSize: 12, color: "var(--gray-500)" }}>{booking.patient_phone}</p>
        </div>
      </div>

      {/* Details */}
      <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 18 }}>
        {[
          ["Physician", booking.physician_name],
          ["Specialty", booking.physician_specialty],
          ["Date", formatDate(booking.date)],
          ["Time", formatTime(booking.time_slot)],
          ["Reason", booking.reason],
        ].map(([k, v]) => (
          <div key={k} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, gap: 12 }}>
            <span style={{ color: "var(--gray-500)", flexShrink: 0 }}>{k}</span>
            <span style={{ fontWeight: 500, color: "var(--navy)", textAlign: "right" }}>{v}</span>
          </div>
        ))}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13 }}>
          <span style={{ color: "var(--gray-500)" }}>Status</span>
          <StatusBadge status={booking.status} />
        </div>
      </div>

      {booking.notes && (
        <div
          style={{
            background: "var(--gray-50)",
            borderRadius: "var(--radius-md)",
            padding: "10px 12px",
            marginBottom: 18,
            borderLeft: "3px solid var(--blue-mid)",
          }}
        >
          <p
            style={{
              margin: "0 0 4px",
              fontSize: 11,
              color: "var(--gray-500)",
              fontWeight: 600,
              textTransform: "uppercase",
              letterSpacing: "0.04em",
            }}
          >
            Patient Notes
          </p>
          <p style={{ margin: 0, fontSize: 13, color: "var(--gray-700)", lineHeight: 1.5 }}>{booking.notes}</p>
        </div>
      )}

      <div
        style={{
          paddingTop: 14,
          borderTop: "1px solid var(--gray-200)",
          display: "flex",
          flexDirection: "column",
          gap: 8,
        }}
      >
        {booking.status === "pending" && (
          <>
            <Button variant="success" fullWidth loading={loading} onClick={() => handleStatus("confirmed")}>
              ✓ Confirm Appointment
            </Button>
            <Button variant="danger" fullWidth loading={loading} onClick={() => handleStatus("cancelled")}>
              ✕ Cancel Appointment
            </Button>
          </>
        )}
        {booking.status === "confirmed" && (
          <Button variant="danger" fullWidth loading={loading} onClick={() => handleStatus("cancelled")}>
            Cancel Appointment
          </Button>
        )}

        {booking.status === "cancelled" && (
          <>
            <Button variant="success" fullWidth loading={loading} onClick={() => handleStatus("confirmed")}>
              Restore & Confirm
            </Button>
            <Button
              variant="ghost"
              fullWidth
              loading={deleting}
              onClick={async () => {
                await deleteBooking();
                onClose(); // Close panel
                onStatusChange({ id: booking.id, deleted: true }); // Trigger a refresh
              }}
              style={{ color: "var(--red)", marginTop: 8 }}
            >
              Permanently Delete
            </Button>
          </>
        )}
      </div>

      <p style={{ margin: "12px 0 0", fontSize: 11, color: "var(--gray-300)", textAlign: "center" }}>
        Booked {timeAgo(booking.created_at)} · Updated {timeAgo(booking.updated_at)}
      </p>
    </div>
  );
}

// ─── Main AdminPage ───────────────────────────────────────────────────────────

export default function AdminPage({ onStatusUpdate }) {
  const [bookings, setBookings] = useState([]);
  const [stats, setStats] = useState(null);
  const [physicians, setPhysicians] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [filters, setFilters] = useState({ search: "", status: "", physician_id: "" });

  // Debounced search
  const [debouncedFilters, setDebouncedFilters] = useState(filters);
  useEffect(() => {
    const t = setTimeout(() => setDebouncedFilters(filters), 300);
    return () => clearTimeout(t);
  }, [filters]);

  // Fetch physicians once
  useEffect(() => {
    api
      .getPhysicians()
      .then((r) => setPhysicians(r.data || []))
      .catch(() => {});
  }, []);

  // Fetch bookings whenever filters change
  useEffect(() => {
    setLoading(true);
    setError("");
    const params = {};
    if (debouncedFilters.status) params.status = debouncedFilters.status;
    if (debouncedFilters.physician_id) params.physician_id = debouncedFilters.physician_id;
    if (debouncedFilters.search) params.search = debouncedFilters.search;

    api
      .getBookings(params)
      .then((r) => {
        setBookings(r.data || []);
        setStats(r.stats);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [debouncedFilters]);

const handleStatusChange = useCallback((updated) => {
    // If the signal says it was deleted, completely remove it from the array
    if (updated.deleted) {
      setBookings((prev) => prev.filter((b) => b.id !== updated.id));
      setSelectedBooking(null);
    } else {
      // Otherwise, just update the status of the existing booking
      setBookings((prev) => prev.map((b) => (b.id === updated.id ? { ...b, ...updated } : b)));
      setSelectedBooking((prev) => (prev?.id === updated.id ? { ...prev, ...updated } : prev));
    }

    // Refresh stats in the background
    api.getBookings({}).then((r) => {
      setStats(r.stats);
      if (onStatusUpdate) onStatusUpdate();
    }).catch(() => {});
  }, [onStatusUpdate]);

  return (
    <div>
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontFamily: "var(--font-serif)", fontSize: 28, color: "var(--navy)", margin: "0 0 6px" }}>
          Appointment Dashboard
        </h1>
        <p style={{ color: "var(--gray-500)", fontSize: 14 }}>
          Manage and review all patient bookings across your practice.
        </p>
      </div>

      <StatsBar stats={stats} />

      {error && <Alert type="error" message={error} onClose={() => setError("")} style={{ marginBottom: 16 }} />}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: selectedBooking ? "1fr 340px" : "1fr",
          gap: 20,
          alignItems: "start",
        }}
      >
        <Card style={{ padding: 0, overflow: "hidden" }}>
          <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--gray-200)" }}>
            <FilterBar filters={filters} setFilters={setFilters} physicians={physicians} />
            <p style={{ margin: 0, fontSize: 12, color: "var(--gray-500)" }}>
              {loading ? "Loading…" : `${bookings.length} booking${bookings.length !== 1 ? "s" : ""} found`}
            </p>
          </div>

          {loading ? (
            <LoadingScreen text="Loading bookings…" />
          ) : (
            <BookingTable
              bookings={bookings}
              selectedId={selectedBooking?.id}
              onSelect={(b) => setSelectedBooking((prev) => (prev?.id === b.id ? null : b))}
            />
          )}
        </Card>

        {selectedBooking && (
          <DetailPanel
            booking={selectedBooking}
            onClose={() => setSelectedBooking(null)}
            onStatusChange={handleStatusChange}
          />
        )}
      </div>
    </div>
  );
}
