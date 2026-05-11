// src/App.jsx
import React, { useState, useEffect, useCallback } from "react";
import BookingPage from "./pages/BookingPage.jsx";
import AdminPage from "./pages/AdminPage.jsx";
import { api } from "./utils/api.js";

function Nav({ view, setView, pendingCount }) {
  return (
    <nav style={{
      position: "sticky", top: 0, zIndex: 100,
      background: "rgba(255,255,255,0.95)",
      backdropFilter: "blur(10px)",
      borderBottom: "1px solid var(--gray-200)",
      height: "var(--nav-height)",
      display: "flex", alignItems: "center",
    }}>
      <div style={{ maxWidth: 1100, width: "100%", margin: "0 auto", padding: "0 28px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        {/* Logo */}
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{
            width: 32, height: 32, borderRadius: 8,
            background: "linear-gradient(135deg, #1a6cf6 0%, #0A2540 100%)",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <span style={{ color: "#fff", fontSize: 15, fontWeight: 800, letterSpacing: "-1px", fontFamily: "var(--font-serif)", fontStyle: "italic" }}>V</span>
          </div>
          <div>
            <span style={{ fontFamily: "var(--font-serif)", fontSize: 18, fontWeight: 400, color: "var(--navy)", letterSpacing: "-0.3px" }}>Vero</span>
            <span style={{ fontSize: 11, color: "var(--gray-300)", marginLeft: 6 }}>Book</span>
          </div>
        </div>

        {/* Tab switcher */}
        <div style={{ display: "flex", background: "var(--gray-100)", borderRadius: "var(--radius-md)", padding: 3, gap: 2 }}>
          {[
            { key: "patient", label: "Book Appointment" },
            { key: "admin",   label: "Admin Dashboard" },
          ].map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setView(key)}
              style={{
                padding: "6px 16px", fontSize: 13, fontWeight: 500,
                borderRadius: "calc(var(--radius-md) - 2px)", border: "none",
                background: view === key ? "var(--white)" : "transparent",
                color: view === key ? "var(--navy)" : "var(--gray-500)",
                boxShadow: view === key ? "var(--shadow-sm)" : "none",
                transition: "all 150ms", cursor: "pointer",
                position: "relative",
              }}
            >
              {label}
              {key === "admin" && pendingCount > 0 && (
                <span style={{
                  position: "absolute", top: 2, right: 4,
                  width: 17, height: 17, borderRadius: "50%",
                  background: "var(--amber)", color: "#fff",
                  fontSize: 10, fontWeight: 700,
                  display: "flex", alignItems: "center", justifyContent: "center",
                }}>
                  {pendingCount > 9 ? "9+" : pendingCount}
                </span>
              )}
            </button>
          ))}
        </div>
        
        {/* Empty right slot for layout balance */}
        <div style={{ width: 34 }}></div>
      </div>
    </nav>
  );
}

export default function App() {
  const [view, setView] = useState("patient");
  const [pendingCount, setPendingCount] = useState(0);

  // Reusable function to instantly fetch the pending count
  const refreshPendingCount = useCallback(() => {
    api.getBookings({ status: "pending" })
      .then((r) => setPendingCount(r.stats?.pending ?? 0))
      .catch(() => {});
  }, []);

  // Fetch immediately on load, and set a 30s backup timer
  useEffect(() => {
    refreshPendingCount();
    const interval = setInterval(refreshPendingCount, 30000);
    return () => clearInterval(interval);
  }, [refreshPendingCount]);

  // INSTANT SYNC: Anytime the user clicks a new tab, refresh the count immediately
  useEffect(() => {
    refreshPendingCount();
  }, [view, refreshPendingCount]);

  return (
    <>
      <Nav view={view} setView={setView} pendingCount={pendingCount} />

      <main style={{ maxWidth: 1100, margin: "0 auto", padding: "36px 28px" }}>
        {view === "patient" ? (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 300px", gap: 28, alignItems: "start" }}>
            {/* Booking form */}
            <div style={{ background: "var(--white)", border: "1px solid var(--gray-200)", borderRadius: "var(--radius-xl)", padding: 32, boxShadow: "var(--shadow-sm)" }}>
              <BookingPage onBookingComplete={refreshPendingCount} />
            </div>

            {/* Sidebar */}
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div style={{ background: "var(--white)", border: "1px solid var(--gray-200)", borderRadius: "var(--radius-lg)", padding: 20, boxShadow: "var(--shadow-sm)" }}>
                <p style={{ margin: "0 0 14px", fontWeight: 600, fontSize: 14, color: "var(--navy)" }}>Why book with Vero?</p>
                {[
                  ["✓", "Online booking, 24/7"],
                  ["✓", "Real-time availability"],
                  ["✓", "Instant status updates"],
                  ["✓", "Secure & private"],
                ].map(([icon, text]) => (
                  <div key={text} style={{ display: "flex", gap: 10, marginBottom: 10, fontSize: 13, color: "var(--gray-700)", alignItems: "flex-start" }}>
                    <span style={{ color: "var(--teal)", fontWeight: 700, flexShrink: 0, marginTop: 1 }}>{icon}</span>
                    {text}
                  </div>
                ))}
              </div>

              <div style={{ background: "var(--blue-light)", border: "1px solid var(--blue-mid)", borderRadius: "var(--radius-lg)", padding: 20 }}>
                <p style={{ margin: "0 0 6px", fontWeight: 600, fontSize: 14, color: "var(--navy)" }}>Urgent care?</p>
                <p style={{ margin: "0 0 10px", fontSize: 13, color: "var(--gray-500)" }}>For urgent concerns, call the clinic directly.</p>
                <p style={{ margin: 0, fontWeight: 700, fontSize: 18, color: "var(--blue)", letterSpacing: "-0.3px" }}>416-555-3261</p>
              </div>

              <div style={{ background: "var(--gray-50)", border: "1px solid var(--gray-200)", borderRadius: "var(--radius-lg)", padding: 16 }}>
                <p style={{ margin: "0 0 8px", fontSize: 12, fontWeight: 600, color: "var(--gray-500)", textTransform: "uppercase", letterSpacing: "0.05em" }}>Clinic Hours</p>
                {[["Mon – Fri", "9:00 AM – 5:00 PM"], ["Saturday", "Closed"], ["Sunday", "Closed"]].map(([day, hours]) => (
                  <div key={day} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 6, color: "var(--gray-700)" }}>
                    <span style={{ color: "var(--gray-500)" }}>{day}</span>
                    <span style={{ fontWeight: 500 }}>{hours}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <AdminPage onStatusUpdate={refreshPendingCount} />
        )}
      </main>
    </>
  );
}