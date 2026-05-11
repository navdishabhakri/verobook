// server/index.js
// Entry point for the VeroBook Express API.

const express = require("express");
const cors = require("cors");
const morgan = require("morgan");
const path = require("path");
const { initDb } = require("./db/database");
const physiciansRouter = require("./routes/physicians");
const bookingsRouter = require("./routes/bookings");
const { errorHandler, notFound } = require("./middleware/errorHandler");

// ─── Initialise ──────────────────────────────────────────────────────────────

const app = express();
const PORT = 3001;

// Initialize & seed database on startup
initDb();

// ─── Middleware ──────────────────────────────────────────────────────────────

// HTTP request logger (dev mode shows method, url, status, response-time)
app.use(morgan("dev"));

// CORS: allow the Vite dev server (port 5173) and any same-origin request
app.use(cors({
  origin: [
    "http://localhost:5173",
    "http://localhost:3000",
    /^http:\/\/localhost:\d+$/,
  ],
  methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
}));

// Parse JSON request bodies
app.use(express.json());

// ─── API Routes ──────────────────────────────────────────────────────────────

app.use("/api/physicians", physiciansRouter);
app.use("/api/bookings",   bookingsRouter);

// Health-check endpoint (useful for CI/CD and load balancers)
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString(), uptime: process.uptime() });
});

// ─── Error Handling ──────────────────────────────────────────────────────────

app.use(notFound);
app.use(errorHandler);

// ─── Start ───────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`\n VeroBook API running on http://localhost:${PORT}`);
  console.log(`   Health check: http://localhost:${PORT}/api/health`);
});

module.exports = app; // Export for testing
