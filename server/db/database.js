// db/database.js
// Uses better-sqlite3 for a synchronous, zero-config embedded database.
// In production this would be replaced by PostgreSQL (same query interface via pg/kysely).

const Database = require("better-sqlite3");
const path = require("path");
const { v4: uuidv4 } = require("uuid");

const DB_PATH = path.join(__dirname, "verobook.db");

let db;

function getDb() {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma("journal_mode = WAL");   // Write-Ahead Logging: better concurrent reads
    db.pragma("foreign_keys = ON");    // Enforce referential integrity
  }
  return db;
}

function initDb() {
  const db = getDb();

  db.exec(`
    CREATE TABLE IF NOT EXISTS physicians (
      id          TEXT PRIMARY KEY,
      name        TEXT NOT NULL,
      specialty   TEXT NOT NULL,
      bio         TEXT NOT NULL,
      avatar      TEXT NOT NULL,
      created_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS availability (
      id            TEXT PRIMARY KEY,
      physician_id  TEXT NOT NULL REFERENCES physicians(id) ON DELETE CASCADE,
      day_of_week   INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
      start_time    TEXT NOT NULL,
      end_time      TEXT NOT NULL,
      slot_minutes  INTEGER NOT NULL DEFAULT 30
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id              TEXT PRIMARY KEY,
      patient_name    TEXT NOT NULL,
      patient_email   TEXT NOT NULL,
      patient_phone   TEXT NOT NULL,
      physician_id    TEXT NOT NULL REFERENCES physicians(id),
      date            TEXT NOT NULL,
      time_slot       TEXT NOT NULL,
      reason          TEXT NOT NULL,
      notes           TEXT DEFAULT '',
      status          TEXT NOT NULL DEFAULT 'pending'
                        CHECK (status IN ('pending','confirmed','cancelled')),
      created_at      TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_bookings_physician_date
      ON bookings (physician_id, date);

    CREATE INDEX IF NOT EXISTS idx_bookings_status
      ON bookings (status);

    CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_active_slot 
      ON bookings (physician_id, date, time_slot) 
      WHERE status != 'cancelled';
  `);

  // Seed physicians if table is empty
  const count = db.prepare("SELECT COUNT(*) as n FROM physicians").get();
  if (count.n === 0) {
    seedData(db);
  }

  return db;
}

function seedData(db) {
  const physicians = [
    { id: uuidv4(), name: "Dr. Sarah Chen",   specialty: "Family Medicine",   avatar: "SC", bio: "15 years of experience in family medicine and preventative care. Committed to building long-term relationships with patients and their families." },
    { id: uuidv4(), name: "Dr. Marcus Reid",   specialty: "Internal Medicine", avatar: "MR", bio: "Specializes in complex chronic disease management including diabetes, hypertension, and autoimmune conditions." },
    { id: uuidv4(), name: "Dr. Priya Nair",    specialty: "Cardiology",        avatar: "PN", bio: "Board-certified cardiologist focused on preventative heart health and non-invasive cardiac imaging." },
    { id: uuidv4(), name: "Dr. James Osei",    specialty: "Dermatology",       avatar: "JO", bio: "Expert in medical and cosmetic dermatology with a focus on skin cancer detection and chronic skin conditions." },
  ];

  const insertPhysician = db.prepare(
    "INSERT INTO physicians (id, name, specialty, bio, avatar) VALUES (?, ?, ?, ?, ?)"
  );

  const insertAvailability = db.prepare(
    "INSERT INTO availability (id, physician_id, day_of_week, start_time, end_time, slot_minutes) VALUES (?, ?, ?, ?, ?, ?)"
  );

  const insertBooking = db.prepare(`
    INSERT INTO bookings (id, patient_name, patient_email, patient_phone, physician_id, date, time_slot, reason, notes, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const seedAll = db.transaction(() => {
    for (const p of physicians) {
      insertPhysician.run(p.id, p.name, p.specialty, p.bio, p.avatar);

      // Each physician works Mon–Fri, 9am–5pm
      for (let day = 1; day <= 5; day++) {
        insertAvailability.run(uuidv4(), p.id, day, "09:00", "17:00", 30);
      }
    }

    // Seed bookings relative to today
    const today = new Date();
    const fmt = (d) => d.toISOString().split("T")[0];
    const addDays = (d, n) => { const r = new Date(d); r.setDate(r.getDate() + n); return r; };

    // Returns the date N weekdays from today, skipping Saturday and Sunday
  function addWeekdays(date, n) {
  const result = new Date(date);
  let added = 0;
  while (added < n) {
    result.setDate(result.getDate() + 1);
    const day = result.getDay();
    if (day !== 0 && day !== 6) added++;
  }
  return result;
}
    
    const seeds = [
      { name: "Emma Walsh",    email: "emma@example.com",   phone: "416-555-0181", pid: physicians[0].id, date: fmt(today),           time: "09:00", reason: "Annual Physical",       notes: "First visit — general check-up.", status: "confirmed" },
      { name: "Liam Nguyen",   email: "liam@example.com",   phone: "647-555-0192", pid: physicians[1].id, date: fmt(addWeekdays(today, 1)), time: "10:00", reason: "Follow-up Visit",       notes: "Checking on blood pressure medication.", status: "pending" },
      { name: "Sofia Martins", email: "sofia@example.com",  phone: "905-555-0133", pid: physicians[2].id, date: fmt(today),           time: "14:00", reason: "New Symptoms",           notes: "Experiencing chest tightness during exercise.", status: "confirmed" },
      { name: "Noah Brown",    email: "noah@example.com",   phone: "416-555-0145", pid: physicians[0].id, date: fmt(addWeekdays(today, 1)), time: "11:00", reason: "Lab Results Review",    notes: "", status: "cancelled" },
      { name: "Aisha Patel",   email: "aisha@example.com",  phone: "647-555-0167", pid: physicians[3].id, date: fmt(addWeekdays(today,3)), time: "15:00", reason: "Prescription Refill",   notes: "Also interested in discussing eczema treatment.", status: "pending" },
      { name: "Carlos Rivera", email: "carlos@example.com", phone: "905-555-0221", pid: physicians[1].id, date: fmt(addWeekdays(today, 2)), time: "13:00", reason: "Mental Health Check-in", notes: "", status: "pending" },
    ];

    const now = new Date().toISOString();
    for (const s of seeds) {
      try {
        insertBooking.run(uuidv4(), s.name, s.email, s.phone, s.pid, s.date, s.time, s.reason, s.notes, s.status, now, now);
      } catch (_) {
        // Ignore duplicate slot conflicts on re-seed
      }
    }
  });

  seedAll();
}

module.exports = { getDb, initDb };