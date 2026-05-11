// src/components/ui.jsx
// Reusable primitive components used across the app.

// ─── Button ──────────────────────────────────────────────────────────────────

const BUTTON_STYLES = {
  primary: {
    background: "var(--blue)", color: "#fff", border: "none",
    boxShadow: "0 1px 3px rgba(26,108,246,0.3)",
  },
  secondary: {
    background: "var(--white)", color: "var(--gray-700)",
    border: "1.5px solid var(--gray-200)",
  },
  danger: {
    background: "var(--white)", color: "var(--red)",
    border: "1.5px solid var(--red-light)",
  },
  success: {
    background: "var(--teal)", color: "#fff", border: "none",
    boxShadow: "0 1px 3px rgba(13,159,122,0.3)",
  },
  ghost: {
    background: "transparent", color: "var(--gray-500)", border: "none",
  },
};

export function Button({ children, variant = "primary", size = "md", disabled, loading, onClick, style, type = "button", fullWidth }) {
  const base = BUTTON_STYLES[variant] || BUTTON_STYLES.primary;
  const padding = size === "sm" ? "7px 14px" : size === "lg" ? "13px 28px" : "10px 20px";
  const fontSize = size === "sm" ? 13 : size === "lg" ? 15 : 14;

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      style={{
        ...base,
        padding,
        fontSize,
        fontWeight: 500,
        borderRadius: "var(--radius-md)",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        width: fullWidth ? "100%" : undefined,
        opacity: (disabled || loading) ? 0.55 : 1,
        cursor: (disabled || loading) ? "not-allowed" : "pointer",
        transition: "opacity 150ms, transform 100ms, box-shadow 150ms",
        fontFamily: "var(--font-body)",
        ...style,
      }}
      onMouseEnter={e => { if (!disabled && !loading) e.currentTarget.style.opacity = "0.88"; }}
      onMouseLeave={e => { if (!disabled && !loading) e.currentTarget.style.opacity = "1"; }}
      onMouseDown={e => { if (!disabled && !loading) e.currentTarget.style.transform = "scale(0.985)"; }}
      onMouseUp={e => { e.currentTarget.style.transform = "scale(1)"; }}
    >
      {loading && <Spinner size={14} />}
      {children}
    </button>
  );
}

// ─── Spinner ─────────────────────────────────────────────────────────────────

export function Spinner({ size = 20, color = "currentColor" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={{ animation: "spin 0.75s linear infinite", flexShrink: 0 }}>
      <circle cx="12" cy="12" r="10" stroke={color} strokeWidth="2.5" opacity="0.2" />
      <path d="M12 2a10 10 0 0 1 10 10" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

// ─── StatusBadge ─────────────────────────────────────────────────────────────

const STATUS_CONFIG = {
  pending:   { label: "Pending",   bg: "var(--amber-light)", color: "var(--amber)", dot: "var(--amber)" },
  confirmed: { label: "Confirmed", bg: "var(--teal-light)",  color: "var(--teal)",  dot: "var(--teal)" },
  cancelled: { label: "Cancelled", bg: "var(--red-light)",   color: "var(--red)",   dot: "var(--red)" },
};

export function StatusBadge({ status }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.pending;
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 6,
      background: cfg.bg, color: cfg.color,
      fontSize: 12, fontWeight: 500, padding: "4px 10px",
      borderRadius: 99, letterSpacing: "0.01em",
    }}>
      <span style={{ width: 6, height: 6, borderRadius: "50%", background: cfg.dot, flexShrink: 0 }} />
      {cfg.label}
    </span>
  );
}

// ─── Avatar ──────────────────────────────────────────────────────────────────

const AVATAR_COLORS = [
  { bg: "#dbeafe", color: "#1d4ed8" },
  { bg: "#d1fae5", color: "#065f46" },
  { bg: "#ede9fe", color: "#5b21b6" },
  { bg: "#fce7f3", color: "#9d174d" },
  { bg: "#fed7aa", color: "#9a3412" },
  { bg: "#e0f2fe", color: "#075985" },
];

export function Avatar({ initials, size = 40, index = 0 }) {
  const { bg, color } = AVATAR_COLORS[index % AVATAR_COLORS.length];
  return (
    <div style={{
      width: size, height: size, borderRadius: "50%",
      background: bg, color,
      display: "flex", alignItems: "center", justifyContent: "center",
      fontWeight: 600, fontSize: size * 0.34, flexShrink: 0, letterSpacing: "0.5px",
    }}>
      {initials}
    </div>
  );
}

// ─── Card ────────────────────────────────────────────────────────────────────

export function Card({ children, style, onClick, hoverable }) {
  return (
    <div
      onClick={onClick}
      style={{
        background: "var(--white)",
        border: "1px solid var(--gray-200)",
        borderRadius: "var(--radius-lg)",
        padding: "20px 24px",
        boxShadow: "var(--shadow-sm)",
        cursor: onClick ? "pointer" : undefined,
        transition: hoverable ? "box-shadow 150ms, border-color 150ms" : undefined,
        ...style,
      }}
      onMouseEnter={hoverable ? e => { e.currentTarget.style.boxShadow = "var(--shadow-md)"; e.currentTarget.style.borderColor = "var(--gray-300)"; } : undefined}
      onMouseLeave={hoverable ? e => { e.currentTarget.style.boxShadow = "var(--shadow-sm)"; e.currentTarget.style.borderColor = "var(--gray-200)"; } : undefined}
    >
      {children}
    </div>
  );
}

// ─── FormField ───────────────────────────────────────────────────────────────

export function FormField({ label, error, children, required }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <label style={{ fontSize: 13, fontWeight: 500, color: "var(--gray-700)" }}>
        {label}{required && <span style={{ color: "var(--red)", marginLeft: 3 }}>*</span>}
      </label>
      {children}
      {error && (
        <span style={{ fontSize: 12, color: "var(--red)" }}>{error}</span>
      )}
    </div>
  );
}

// ─── EmptyState ──────────────────────────────────────────────────────────────

export function EmptyState({ icon = "📭", title, subtitle }) {
  return (
    <div style={{ textAlign: "center", padding: "48px 24px", color: "var(--gray-500)" }}>
      <div style={{ fontSize: 36, marginBottom: 12 }}>{icon}</div>
      <p style={{ fontWeight: 500, fontSize: 15, color: "var(--gray-700)", marginBottom: 6 }}>{title}</p>
      {subtitle && <p style={{ fontSize: 13 }}>{subtitle}</p>}
    </div>
  );
}

// ─── Alert ───────────────────────────────────────────────────────────────────

export function Alert({ type = "error", message, onClose, style }) {
  if (!message) return null;
  const styles = {
    error: { bg: "var(--red-light)", color: "var(--red)", border: "#fca5a5" },
    success: { bg: "var(--teal-light)", color: "var(--teal)", border: "#6ee7b7" },
    info: { bg: "var(--blue-light)", color: "var(--blue)", border: "var(--blue-mid)" },
  };
  const s = styles[type];
  return (
    <div style={{
      background: s.bg, color: s.color, border: `1px solid ${s.border}`,
      borderRadius: "var(--radius-md)", padding: "12px 16px",
      fontSize: 13, fontWeight: 500,
      display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12,
      ...style,
    }}>
      <span>{message}</span>
      {onClose && <button onClick={onClose} style={{ background: "none", border: "none", color: "inherit", fontSize: 16, cursor: "pointer", lineHeight: 1, flexShrink: 0 }}>×</button>}
    </div>
  );
}

// ─── LoadingScreen ───────────────────────────────────────────────────────────

export function LoadingScreen({ text = "Loading…" }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: 280, gap: 14, color: "var(--gray-500)" }}>
      <Spinner size={28} color="var(--blue)" />
      <span style={{ fontSize: 14 }}>{text}</span>
    </div>
  );
}
