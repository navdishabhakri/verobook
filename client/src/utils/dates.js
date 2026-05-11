// src/utils/dates.js

/**
 * Returns an array of date objects for the next `count` days starting today.
 */
export function getUpcomingDates(count = 14) {
  const dates = [];
  for (let i = 0; i < count; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const iso = d.toISOString().split("T")[0];
    dates.push({
      iso,
      day: d.getDate(),
      weekday: d.toLocaleDateString("en-CA", { weekday: "short" }),
      month: d.toLocaleDateString("en-CA", { month: "short" }),
      label: i === 0 ? "Today" : i === 1 ? "Tomorrow" : d.toLocaleDateString("en-CA", { weekday: "long", month: "short", day: "numeric" }),
      isWeekend: d.getDay() === 0 || d.getDay() === 6,
    });
  }
  return dates;
}

/**
 * Format a 24h time string (HH:MM) to 12h with AM/PM.
 */
export function formatTime(hhmm) {
  if (!hhmm) return "";
  const [h, m] = hhmm.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  const hour = h % 12 || 12;
  return `${hour}:${m.toString().padStart(2, "0")} ${period}`;
}

/**
 * Format ISO date string to human-readable.
 */
export function formatDate(iso) {
  if (!iso) return "";
  return new Date(iso + "T12:00:00").toLocaleDateString("en-CA", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });
}

/**
 * Format ISO timestamp to relative time ("2 hours ago", "just now").
 */
export function timeAgo(isoString) {
  const diff = Date.now() - new Date(isoString).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}
