// src/utils/dates.js

/**
 * Returns an array of date objects for the next `count` days starting today.
 */
export function getUpcomingDates(count = 14) {
  const dates = [];
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const LAST_SLOT_MINUTES = 16 * 60 + 30; // 4:30 PM — last bookable slot

  let i = 0;
  let offset = 0;

  // Skip today entirely if we're past the last slot
  if (currentMinutes >= LAST_SLOT_MINUTES) {
    offset = 1;
  }

  while (dates.length < count) {
    const d = new Date();
    d.setDate(d.getDate() + offset + i);

    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    const iso = `${y}-${m}-${day}`;

    const isWeekend = d.getDay() === 0 || d.getDay() === 6;

    // label relative to the *actual* today (offset 0), not the first shown date
    const actualDiff = offset + i;
    const label =
      actualDiff === 0
        ? "Today"
        : actualDiff === 1
        ? "Tomorrow"
        : d.toLocaleDateString("en-CA", {
            weekday: "long", month: "short", day: "numeric",
          });

    dates.push({ iso, day: d.getDate(), weekday: d.toLocaleDateString("en-CA", { weekday: "short" }), month: d.toLocaleDateString("en-CA", { month: "short" }), label, isWeekend });
    i++;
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
