# VeroBook — Patient Appointment Booking

A full-stack appointment booking system built as a technical work sample. Patients can browse physicians, check real-time availability, and request appointments. Clinic staff can review, confirm, and manage all bookings from an admin dashboard.

**[Patient View]** → 4-step booking wizard · real-time slot availability · instant confirmation screen  
**[Admin View]** → live stats · filterable booking table · status management with enforced state transitions

---

## Getting Started

### Prerequisites

- Node.js ≥ 18
- macOS only: if `npm install` fails with a native build error, run `xcode-select --install` first, then retry

### Install & Run

```bash
# 1. Clone
git clone <your-repo-url>
cd verobook

# 2. Install dependencies
npm install                  # root (concurrently runner)
cd server && npm install     # Express, better-sqlite3, etc.
cd ../client && npm install  # React, Vite

# 3. Start both servers
npm run dev
```

| Service  | URL                          |
|----------|------------------------------|
| React app | http://localhost:5173        |
| API       | http://localhost:3001        |
| Health check | http://localhost:3001/api/health |

> **No database setup required.** The SQLite database is created and seeded automatically on first run — 4 physicians and 6 sample bookings are ready immediately.

---

## What I Built

### Patient Booking Flow

A four-step wizard that guides patients from physician selection to a confirmed request:

1. **Physician selection** — browse by name, specialty, and bio
2. **Date & time** — 14-day weekday picker; slots generated from physician availability and filtered against existing bookings in real time
3. **Patient details** — name, email, phone (auto-formatted), reason for visit, optional notes; client-side validation before advancing
4. **Review & confirm** — full summary before submission; on confirm, booking is created with `status: pending`

### Admin Dashboard

- **Stats bar** — live counts for total, pending, confirmed, and cancelled bookings; updates to reflect active filters
- **Filterable table** — filter by status, physician, or free-text search across patient name, email, and reason; search is debounced 300ms
- **Detail panel** — clicking any row opens a sticky side panel with full booking details and one-click status actions
- **Delete** — permanently remove cancelled bookings from the panel

---

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/physicians` | List all physicians |
| `GET` | `/api/physicians/:id/slots?date=` | Available 30-min slots for a date |
| `GET` | `/api/bookings` | List bookings (filter by status, physician, search) |
| `GET` | `/api/bookings/:id` | Single booking |
| `POST` | `/api/bookings` | Create booking (lands as `pending`) |
| `PATCH` | `/api/bookings/:id/status` | Confirm or cancel |
| `DELETE` | `/api/bookings/:id` | Hard delete (cancelled only) |
| `GET` | `/api/health` | Health check |

---

## Key Technical Decisions

### SQLite with `better-sqlite3`
Zero infrastructure overhead — no Docker, no connection strings, no setup for the reviewer. The synchronous API also fits Express handlers cleanly. The schema is standard SQL with no SQLite-specific syntax, so switching to PostgreSQL is a near drop-in: replace the driver, remove the pragmas, keep the queries. I noted this explicitly in `db/database.js`.

### Slot availability computed server-side
`GET /api/physicians/:id/slots` generates times from an `availability` table (physician × day-of-week → start/end/interval) and subtracts booked, non-cancelled slots. The client renders what the server says is available — business logic stays on the server where it belongs.

### Double-booking protection at two layers
`POST /api/bookings` checks for slot conflicts inside an atomic transaction before inserting. A partial unique index on `(physician_id, date, time_slot) WHERE status != 'cancelled'` acts as a database-level backstop. Application check + DB constraint means concurrent requests can't race to double-book the same slot.

### Explicit status state machine
`PATCH /api/bookings/:id/status` validates transitions against an explicit map:

```
pending   → confirmed | cancelled
confirmed → cancelled
cancelled → confirmed  (re-checks for slot conflict before restoring)
```

Invalid transitions are rejected at the API layer with a clear error — not silently ignored.

### Centralised API client
All fetch calls route through `src/utils/api.js`. One place for auth headers, error normalisation, and base URL — trivial to mock in tests or swap to a different backend.

### `useAsync` / `useMutation` hooks
Thin wrappers around loading/error state rather than pulling in React Query for a work sample. Both use a `fnRef` pattern to keep the `useCallback` dependency array stable without stale closures. Unmounted-component cleanup via `mountedRef` prevents state updates after navigation.

### Vite proxy
The Vite dev server proxies `/api/*` to Express so the React app never hardcodes a server URL. In production, Express serves the built React files directly — no environment variable plumbing, same behaviour in both modes.

### No UI framework
All components (`Button`, `Card`, `StatusBadge`, `Avatar`, `FormField`, etc.) are written from scratch in `components/ui.jsx` using React primitives and CSS custom properties. Keeps dependencies minimal and demonstrates fluency without hiding implementation behind a component library.

---

## What I'd Improve with More Time

**Authentication & authorisation**  
JWT-based auth with role claims (`patient`, `admin`). Patients see only their own bookings; physicians see only their schedule; admins get the full dashboard.

**Email notifications**  
Transactional emails on booking creation (patient confirmation) and status change (physician alert for new pending; patient notification on confirm/cancel). Would use Resend or Postmark.

**Database**  
Migrate to PostgreSQL for production — proper partial unique indexes, concurrent writes, connection pooling. Add a migrations system (e.g. `node-pg-migrate`) and an audit log table for status changes.

**Patient portal**  
Let patients look up and cancel their own bookings after submission — right now the confirmation screen is a dead end.

**Scheduling improvements**  
Configurable slot duration per physician; blocked dates for holidays/leave; buffer time between appointments.

**API hardening**  
Pagination on `GET /api/bookings`; rate limiting on `POST /api/bookings` to prevent spam; input sanitisation middleware.

**Testing**  
Unit tests for slot generation and conflict detection (Jest); integration tests for each API route (Supertest); end-to-end tests for the full patient flow (Playwright).

**Frontend**  
Responsive layout below ~900px; optimistic UI updates on status changes; error boundary at the root; full accessibility audit (ARIA labels, keyboard navigation, focus management across wizard steps).

**Deployment**  
`Dockerfile` + `docker-compose.yml` for one-command setup; GitHub Actions CI pipeline (lint → test → build → deploy).

---

## Project Structure

```
verobook/
├── client/                  # React + Vite frontend
│   ├── src/
│   │   ├── components/
│   │   │   └── ui.jsx       # Reusable primitives (Button, Card, etc.)
│   │   ├── hooks/
│   │   │   └── useApi.js    # useAsync + useMutation
│   │   ├── pages/
│   │   │   ├── BookingPage.jsx
│   │   │   └── AdminPage.jsx
│   │   └── utils/
│   │       ├── api.js       # Centralised API client
│   │       └── dates.js     # Formatting + slot date helpers
│   └── index.html
└── server/
    ├── db/
    │   └── database.js      # Schema, seed data, DB singleton
    ├── routes/
    │   ├── physicians.js    # GET /physicians, GET /physicians/:id/slots
    │   └── bookings.js      # Full CRUD + status transitions
    ├── middleware/
    │   └── errorHandler.js
    └── index.js             # Express entry point
```

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React 18 + Vite |
| Styling | CSS custom properties + inline styles (no UI framework) |
| API | Node.js + Express |
| Validation | express-validator (server) + custom hooks (client) |
| Database | SQLite via `better-sqlite3` |
| Dev runner | `concurrently` |
