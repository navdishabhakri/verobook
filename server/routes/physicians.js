// routes/physicians.js
const express = require("express");
const router = express.Router();
const { getDb } = require("../db/database");

/**
 * GET /api/physicians
 * Returns all physicians.
 */

router.get("/", (req, res) => {
  try {
    const db = getDb();
    const physicians = db.prepare("SELECT * FROM physicians ORDER BY name ASC").all();
    res.json({ success: true, data: physicians });
  } catch (err) {
    res.status(500).json({ success: false, error: "Failed to fetch physicians" });
  }
});

/**
 * GET /api/physicians/:id/slots?date=YYYY-MM-DD
 * Returns available 30-min time slots for a physician on a given date.
 * Excludes slots already taken by confirmed or pending bookings.
 */
router.get("/:id/slots", (req, res) => {
  const { id } = req.params;
  const { date } = req.query;

  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return res.status(400).json({ success: false, error: "date query param required (YYYY-MM-DD)" });
  }

  try {
    const db = getDb();

    // Validate physician exists
    const physician = db.prepare("SELECT id FROM physicians WHERE id = ?").get(id);
    if (!physician) {
      return res.status(404).json({ success: false, error: "Physician not found" });
    }

    // Get physician availability for this day of week (0=Sun, 1=Mon, …)
    const dayOfWeek = new Date(date + "T12:00:00").getDay();
    const avail = db.prepare(
      "SELECT * FROM availability WHERE physician_id = ? AND day_of_week = ?"
    ).get(id, dayOfWeek);

    if (!avail) {
      return res.json({ success: true, data: [] }); // Not working that day
    }

    // Generate all slots from start_time to end_time
    const allSlots = generateSlots(avail.start_time, avail.end_time, avail.slot_minutes);

    // Get booked (non-cancelled) slots for this physician+date
    const booked = db.prepare(`
      SELECT time_slot FROM bookings
      WHERE physician_id = ? AND date = ? AND status != 'cancelled'
    `).all(id, date).map((r) => r.time_slot);

    const bookedSet = new Set(booked);

    // Calculate current time to disable past slots if booking for today
    const now = new Date();
    // Safely format today's date as YYYY-MM-DD
    const todayStr = now.getFullYear() + "-" + 
                     String(now.getMonth() + 1).padStart(2, "0") + "-" + 
                     String(now.getDate()).padStart(2, "0");
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    const slots = allSlots.map((time) => {
      const [h, m] = time.split(":").map(Number);
      const slotMinutes = h * 60 + m;
      
      // It is in the past if the selected date is today AND the time has passed
      const isPastToday = (date === todayStr) && (slotMinutes <= currentMinutes);

      return {
        time,
        available: !bookedSet.has(time) && !isPastToday,
      };
    });

    res.json({ success: true, data: slots, date, physicianId: id });
  } catch (err) {
    res.status(500).json({ success: false, error: "Failed to fetch slots" });
  }
});

// Helper: generate HH:MM slots between start and end
function generateSlots(start, end, intervalMinutes) {
  const slots = [];
  const [startH, startM] = start.split(":").map(Number);
  const [endH, endM] = end.split(":").map(Number);
  let current = startH * 60 + startM;
  const endTotal = endH * 60 + endM;

  while (current < endTotal) {
    const h = Math.floor(current / 60).toString().padStart(2, "0");
    const m = (current % 60).toString().padStart(2, "0");
    slots.push(`${h}:${m}`);
    current += intervalMinutes;
  }

  return slots;
}

module.exports = router;
