// routes/bookings.js
const express = require("express");
const router = express.Router();
const { body, param, query, validationResult } = require("express-validator");
const { v4: uuidv4 } = require("uuid");
const { getDb } = require("../db/database");

// ─── Middleware ──────────────────────────────────────────────────────────────

function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({ success: false, errors: errors.array() });
  }
  next();
}

// ─── Routes ──────────────────────────────────────────────────────────────────

/**
 * GET /api/bookings
 * Admin: list all bookings with optional filters.
 * Query params: status, physician_id, search, date
 */
router.get(
  "/",
  [
    query("status").optional().isIn(["pending", "confirmed", "cancelled"]),
    query("physician_id").optional().isString(),
    query("search").optional().isString().trim(),
    query("date").optional().matches(/^\d{4}-\d{2}-\d{2}$/),
  ],
  validate,
  (req, res) => {
    try {
      const db = getDb();
      const { status, physician_id, search, date } = req.query;

      let sql = `
        SELECT
          b.*,
          p.name   AS physician_name,
          p.specialty AS physician_specialty,
          p.avatar AS physician_avatar
        FROM bookings b
        JOIN physicians p ON b.physician_id = p.id
        WHERE 1=1
      `;
      const params = [];

      if (status) {
        sql += " AND b.status = ?";
        params.push(status);
      }
      if (physician_id) {
        sql += " AND b.physician_id = ?";
        params.push(physician_id);
      }
      if (date) {
        sql += " AND b.date = ?";
        params.push(date);
      }
      if (search) {
        sql += " AND (b.patient_name LIKE ? OR b.reason LIKE ? OR b.patient_email LIKE ?)";
        const like = `%${search}%`;
        params.push(like, like, like);
      }

      sql += " ORDER BY b.date ASC, b.time_slot ASC";

      const bookings = db.prepare(sql).all(...params);

      // Aggregate stats for dashboard (Now dynamically respects filters)
      const statsSql = `
        SELECT
          COUNT(*) AS total,
          SUM(CASE WHEN status = 'pending'   THEN 1 ELSE 0 END) AS pending,
          SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END) AS confirmed,
          SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled
        FROM bookings b
        WHERE 1=1 ${sql.split('WHERE 1=1')[1].split('ORDER BY')[0]} 
      `;
      const stats = db.prepare(statsSql).get(...params);

      res.json({ success: true, data: bookings, stats });
    } catch (err) {
      res.status(500).json({ success: false, error: "Failed to fetch bookings" });
    }
  }
);

/**
 * GET /api/bookings/:id
 * Get a single booking by ID.
 */
router.get(
  "/:id",
  [param("id").isUUID()],
  validate,
  (req, res) => {
    try {
      const db = getDb();
      const booking = db.prepare(`
        SELECT b.*, p.name AS physician_name, p.specialty AS physician_specialty
        FROM bookings b
        JOIN physicians p ON b.physician_id = p.id
        WHERE b.id = ?
      `).get(req.params.id);

      if (!booking) {
        return res.status(404).json({ success: false, error: "Booking not found" });
      }

      res.json({ success: true, data: booking });
    } catch (err) {
      res.status(500).json({ success: false, error: "Failed to fetch booking" });
    }
  }
);

/**
 * POST /api/bookings
 * Create a new booking.
 * Validates inputs and checks for slot conflicts before inserting.
 */
router.post(
  "/",
  [
    body("patient_name").trim().notEmpty().withMessage("Patient name is required"),
    body("patient_email").isEmail().normalizeEmail().withMessage("Valid email required"),
    body("patient_phone").trim().notEmpty().withMessage("Phone number is required").custom((value) => {
        const digits = value.replace(/\D/g, "");
        if (digits.length !== 10) {
          throw new Error("Phone number must be exactly 10 digits");
        }
        return true;
      }),
    body("physician_id").isUUID().withMessage("Valid physician ID required"),
    body("date").matches(/^\d{4}-\d{2}-\d{2}$/).withMessage("Date must be YYYY-MM-DD"),
    body("time_slot")
      .matches(/^\d{2}:\d{2}$/).withMessage("Time slot must be HH:MM")
      .custom((value, { req }) => {
        const now = new Date();
        const todayStr = now.getFullYear() + "-" + 
                         String(now.getMonth() + 1).padStart(2, "0") + "-" + 
                         String(now.getDate()).padStart(2, "0");
        
        // If the booking is for today, ensure the requested time hasn't already passed
        if (req.body.date === todayStr) {
          const [h, m] = value.split(":").map(Number);
          const currentMinutes = now.getHours() * 60 + now.getMinutes();
          if (h * 60 + m <= currentMinutes) {
            throw new Error("Cannot book an appointment for a time that has already passed.");
          }
        }
        return true;
      }),
    body("reason").trim().notEmpty().withMessage("Reason for visit is required"),
    body("notes").optional().trim(),
    body("date").custom((value) => {
      const d = new Date(value + "T12:00:00");
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (d < today) throw new Error("Appointment date cannot be in the past");
      return true;
    }),
  ],
  validate,
  (req, res) => {
    try {
      const db = getDb();
      const { patient_name, patient_email, patient_phone, physician_id, date, time_slot, reason, notes } = req.body;

      // Verify physician exists
      const physician = db.prepare("SELECT id FROM physicians WHERE id = ?").get(physician_id);
      if (!physician) {
        return res.status(404).json({ success: false, error: "Physician not found" });
      }

      const id = uuidv4();
      const now = new Date().toISOString();

      // Wrap check and insert in an atomic transaction
      const createBookingTx = db.transaction(() => {
        const conflict = db.prepare(`
          SELECT id FROM bookings
          WHERE physician_id = ? AND date = ? AND time_slot = ? AND status != 'cancelled'
        `).get(physician_id, date, time_slot);

        if (conflict) {
          throw new Error("CONFLICT");
        }

        db.prepare(`
          INSERT INTO bookings (id, patient_name, patient_email, patient_phone, physician_id, date, time_slot, reason, notes, status, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)
        `).run(id, patient_name, patient_email, patient_phone, physician_id, date, time_slot, reason, notes || "", now, now);
      });

      try {
        createBookingTx();
      } catch (txError) {
        if (txError.message === "CONFLICT") {
          return res.status(409).json({ success: false, error: "This time slot is no longer available. Please choose another." });
        }
        throw txError; // Let the main catch block handle database errors
      }

      const booking = db.prepare(`
        SELECT b.*, p.name AS physician_name, p.specialty AS physician_specialty
        FROM bookings b JOIN physicians p ON b.physician_id = p.id
        WHERE b.id = ?
      `).get(id);

      res.status(201).json({ success: true, data: booking });
    } catch (err) {
      res.status(500).json({ success: false, error: "Failed to create booking" });
    }
  }
);


/**
 * PATCH /api/bookings/:id/status
 * Update booking status (confirm / cancel).
 * Validates state transitions: pending→confirmed, pending→cancelled, confirmed→cancelled.
 */
router.patch(
  "/:id/status",
  [
    param("id").isUUID(),
    body("status").isIn(["confirmed", "cancelled"]).withMessage("Status must be 'confirmed' or 'cancelled'"),
  ],
  validate,
  (req, res) => {
    try {
      const db = getDb();
      const { id } = req.params;
      const { status: newStatus } = req.body;

      const booking = db.prepare("SELECT * FROM bookings WHERE id = ?").get(id);
      if (!booking) {
        return res.status(404).json({ success: false, error: "Booking not found" });
      }

      // State machine: define valid transitions
      const validTransitions = {
        pending:   ["confirmed", "cancelled"],
        confirmed: ["cancelled"],
        cancelled: ["confirmed"],  // Allow restoring cancelled bookings
      };

      if (!validTransitions[booking.status]?.includes(newStatus)) {
        return res.status(422).json({
          success: false,
          error: `Cannot transition from '${booking.status}' to '${newStatus}'`,
        });
      }

      // If restoring a cancelled booking, re-check for slot conflict
      if (booking.status === "cancelled" && newStatus === "confirmed") {
        const conflict = db.prepare(`
          SELECT id FROM bookings
          WHERE physician_id = ? AND date = ? AND time_slot = ? AND status != 'cancelled' AND id != ?
        `).get(booking.physician_id, booking.date, booking.time_slot, id);

        if (conflict) {
          return res.status(409).json({ success: false, error: "Cannot restore: this slot has since been booked by another patient." });
        }
      }

      db.prepare(`
        UPDATE bookings SET status = ?, updated_at = ? WHERE id = ?
      `).run(newStatus, new Date().toISOString(), id);

      const updated = db.prepare(`
        SELECT b.*, p.name AS physician_name, p.specialty AS physician_specialty
        FROM bookings b JOIN physicians p ON b.physician_id = p.id
        WHERE b.id = ?
      `).get(id);

      res.json({ success: true, data: updated });
    } catch (err) {

      res.status(500).json({ success: false, error: "Failed to update booking status" });
    }
  }
);

/**
 * DELETE /api/bookings/:id
 * Hard delete — only for cancelled bookings (data hygiene).
 */
router.delete(
  "/:id",
  [param("id").isUUID()],
  validate,
  (req, res) => {
    try {
      const db = getDb();
      const booking = db.prepare("SELECT * FROM bookings WHERE id = ?").get(req.params.id);

      if (!booking) {
        return res.status(404).json({ success: false, error: "Booking not found" });
      }
      if (booking.status !== "cancelled") {
        return res.status(422).json({ success: false, error: "Only cancelled bookings can be deleted" });
      }

      db.prepare("DELETE FROM bookings WHERE id = ?").run(req.params.id);
      res.json({ success: true, message: "Booking deleted" });
    } catch (err) {
      res.status(500).json({ success: false, error: "Failed to delete booking" });
    }
  }
);

module.exports = router;