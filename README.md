# VeroBook

A full-stack patient appointment booking system. Patients can browse physicians, check real-time slot availability, and submit appointment requests. Physicians and clinic staff can review, confirm, and cancel bookings from an admin dashboard.

---

## Tech Stack

| Layer    | Technology                                     |
|----------|------------------------------------------------|
| API      | Node.js + Express.js                           |
| Database | SQLite via `better-sqlite3` (zero-config, embedded) |
| Frontend | React 18 + Vite (no UI framework — hand-rolled components) |
| Styling  | CSS custom properties + inline styles          |

---

## Getting Started

### Prerequisites

- Node.js ≥ 18

### Install

```bash
# From the project root
npm install               # installs concurrently (dev runner)
cd server && npm install  # installs Express, better-sqlite3, etc.
cd ../client && npm install  # installs React, Vite
```

### Run (development)

```bash
# From project root — starts both servers concurrently
npm run dev
```

- **API server:** http://localhost:3001  
- **React app:** http://localhost:5173 (Vite proxies `/api/*` to Express)
---

## API Reference

| Method   | Endpoint                          | Description                                   |
|----------|-----------------------------------|-----------------------------------------------|
| `GET`    | `/api/physicians`                 | List all physicians                           |
| `GET`    | `/api/physicians/:id/slots?date=` | Available 30-min time slots for a date        |
| `GET`    | `/api/bookings`                   | List bookings (filterable by status, physician, search) |
| `GET`    | `/api/bookings/:id`               | Get single booking                            |
| `POST`   | `/api/bookings`                   | Create a new booking (pending)                |
| `PATCH`  | `/api/bookings/:id/status`        | Update status (confirm / cancel)              |
| `DELETE` | `/api/bookings/:id`               | Hard delete (cancelled bookings only)         |
| `GET`    | `/api/health`                     | Health check                                  |

---

## What I Built

### Patient flow

A four-step booking wizard:

1. **Physician selection** — Browse available physicians with specialty and bio.
2. **Date & time** — 14-day date picker (weekdays only). Time slots are generated from physician availability records and filtered against existing non-cancelled bookings in real time.
3. **Patient details** — Name, email, phone, reason for visit, optional notes. Inline validation before advancing.
4. **Review & confirm** — Full summary before submission. On submit, a `POST /api/bookings` request is made; the new booking lands with `status: pending`.

### Admin dashboard

- **Stats bar** — Live totals for all, pending, confirmed, and cancelled bookings.
- **Filterable table** — Filter by status, physician, or free-text search (patient name, email, reason). Search is debounced 300ms to avoid excessive API calls.
- **Detail panel** — Clicking a row opens a sticky side panel with full booking details and action buttons. State updates are reflected immediately in the table via optimistic local state.
- **Status management** — Server enforces valid state transitions (`pending → confirmed`, `pending/confirmed → cancelled`, `cancelled → confirmed`). Re-confirming a cancelled booking re-checks for slot conflicts.

---

## Key Technical Decisions

**SQLite with `better-sqlite3` for the database**  
Synchronous SQLite is ideal here: zero infrastructure, no connection pooling needed, and `better-sqlite3`'s synchronous API is actually cleaner for Express handlers than async Postgres wrappers in a single-process app. The schema, indexes, and seed data are all defined in one file (`db/database.js`) so the app is self-contained. The database file is created automatically on first run.

The switch to PostgreSQL (for production) would be a near drop-in: replace `better-sqlite3` with `pg` or `kysely`, change the pragma calls, and keep the same SQL. I deliberately wrote standard SQL (no SQLite-isms) to keep that migration path clean.

**Slot availability computed server-side**  
The `/physicians/:id/slots` endpoint generates available times from an `availability` table (physician × day_of_week → start/end/interval) and then subtracts booked (non-cancelled) slots. This means the client never needs to know business rules about working hours — it just renders what the server says is available. This is the right separation: business logic belongs on the server.

**Conflict detection at the DB layer**  
`POST /api/bookings` checks for slot conflicts in the same transaction before inserting. There's also a `UNIQUE (physician_id, date, time_slot, status)` constraint as a last-resort guard (though the filtered unique index only works for one status value in SQLite — the application-level check is the real protection).

**State machine for booking status**  
`PATCH /api/bookings/:id/status` validates status transitions against an explicit map rather than just accepting any new value. This prevents invalid state moves (e.g. `cancelled → pending`) and documents the intended lifecycle clearly.

**Centralised API client**  
All `fetch` calls go through `src/utils/api.js`. This means: one place to add auth headers, one place to handle global errors, and easy mocking for tests.

**Custom `useAsync` / `useMutation` hooks**  
Rather than pulling in React Query for a work sample, I wrote thin hooks that handle loading/error state consistently. `useAsync` handles data fetching, `useMutation` handles form submissions. Both handle unmounted-component cleanup via `mountedRef`.

**Vite proxy in development**  
The Vite dev server proxies `/api/*` to Express, so the React app never hardcodes a server URL. In production, Express serves the built React files directly. This means the same app works in both modes without any environment-variable plumbing.

**No UI framework**  
All components (`Button`, `Card`, `StatusBadge`, `Avatar`, `FormField`, etc.) are written from scratch in `components/ui.jsx`. For a work sample, this demonstrates fluency with React primitives and avoids black-box dependencies.

---

## What I Would Improve with More Time

**Authentication & authorisation**  
- JWT-based auth with role claims: `patient` and `admin`
- Patients log in to view/cancel their own bookings
- Physicians only see their own schedule

**Database**  
- Migrate to PostgreSQL for production (concurrent writes, proper `UNIQUE` partial indexes, connection pooling via `pg-pool`)
- Add a migrations system (e.g. `db-migrate` or `node-pg-migrate`)
- Soft-delete instead of hard-delete, with an audit log table for status changes

**API improvements**  
- Pagination on `GET /api/bookings`
- Rate limiting (e.g. `express-rate-limit`) on `POST /api/bookings` to prevent spam
- Input sanitization middleware

**Notifications**  
- Email confirmation on booking creation (Resend or SendGrid)
- Physician email alert on new pending booking
- 24-hour reminder to patients

**Scheduling logic**  
- Physician-specific blocked dates (holidays, leave)
- Configurable slot duration per physician
- Buffer time between appointments

**Testing**  
- Unit tests for slot generation and conflict detection logic (Jest)
- Integration tests for each API endpoint (Supertest)
- End-to-end tests for the full patient booking flow (Playwright)

**Frontend**  
- Responsive/mobile layout — the current grid breaks below ~900px
- Optimistic UI updates on status changes (currently waits for server response)
- Error boundary at the root to gracefully handle unexpected crashes
- Accessibility audit (ARIA labels, keyboard nav, focus management in the multi-step form)

**Deployment**  
- `Dockerfile` + `docker-compose.yml` for one-command local setup
- GitHub Actions CI pipeline (lint → test → build → deploy)
- Environment-based config with `dotenv`
