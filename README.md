# Event Ticket Booking System

A full-stack event ticket booking application built as a TDD kata. **Phase 4: Bookings is complete**. See [PLAN-Readme.md](./PLAN-Readme.md) for the phase-by-phase plan.

## Technology

- **Frontend:** React, Vite, TypeScript, Tailwind CSS, React Router
- **Backend:** Node.js, Express, TypeScript
- **Database:** PostgreSQL, Prisma
- **Testing:** Jest and Supertest (backend); Vitest and React Testing Library (frontend)

## Prerequisites

- Node.js 20.19 or newer
- npm
- Docker Compose v2

## Local setup

From the repository root, copy the example environment files and start PostgreSQL:

```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
docker compose up -d
```

Update the placeholder JWT secret and admin password in `backend\.env` before using the application. The Compose service creates the `ticket_booking` development database and a separate `ticket_booking_test` database.

Install dependencies, apply the initial migration, and seed the configured admin:

```powershell
Set-Location backend
npm install
npm run migrate
npm run seed
```

Start the backend in one terminal:

```powershell
Set-Location backend
npm run dev
```

Start the frontend in another terminal:

```powershell
Set-Location frontend
npm install
npm run dev
```

The Vite development server prints the frontend URL (normally `http://localhost:5173`). The backend listens on port `3000` by default.

## Environment variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Runtime PostgreSQL connection |
| `DIRECT_URL` | Direct PostgreSQL connection for migrations |
| `TEST_DATABASE_URL` | Test database connection |
| `TEST_DIRECT_URL` | Direct test database connection for migrations |
| `JWT_SECRET` | Secret used to sign access tokens |
| `JWT_EXPIRES_IN` | Token lifetime (defaults to `1h`) |
| `ADMIN_EMAIL` | Email for the seeded administrator |
| `ADMIN_PASSWORD` | Password for the seeded administrator |
| `PORT` | Backend port (defaults to `3000`) |
| `CORS_ORIGIN` | Allowed frontend origin |
| `VITE_API_URL` | Backend API base URL used by the frontend |

## Health check

`GET http://localhost:3000/api/health` returns:

```json
{ "status": "ok" }
```

## Events API

Event creation, updates, deletion, and capacity changes require an admin token. Listing and search require authentication.

| Method | Path | Behavior |
|---|---|---|
| `POST` | `/api/events` | Create an event |
| `GET` | `/api/events` | List upcoming events ordered by date |
| `GET` | `/api/events/search` | Search upcoming events |
| `PUT` | `/api/events/:id` | Update event details |
| `DELETE` | `/api/events/:id` | Delete only events without bookings |
| `POST` | `/api/events/:id/add-seats` | Atomically increase total and available seats |

Event prices use integer cents (`priceCents`, `minPrice`, `maxPrice`). Creating an event with a date at or before the current time returns `400`. Search filters combine with AND semantics; name and venue matching are case-insensitive and partial. Search supports `q`, `venue`, `category`, `from`, `to`, `minPrice`, `maxPrice`, `page`, and `limit`. Categories are `CONCERT`, `CONFERENCE`, `SPORTS`, and `THEATRE`.

## Booking rules

- An event has started when `dateTime <= now`, including an event that starts exactly at the current time.
- Missing or invalid tickets return `400`.
- Insufficient seats, a past event, and cancellation after the event starts return `422`.
- Only the booking owner can cancel it. An admin who is not the owner receives `403`.
- Booking prices are snapshotted in cents, while available seats are decremented and restored atomically.
- Seat reservation uses a conditional `UPDATE` inside a transaction so parallel requests cannot oversell the last seats.

| Method | Path | Behavior |
|---|---|---|
| `POST` | `/api/events/:id/book` | Reserve tickets for the authenticated user |
| `GET` | `/api/bookings/me` | List the authenticated user's bookings |
| `POST` | `/api/bookings/:id/cancel` | Cancel a confirmed booking owned by the authenticated user |

## Tests and checks

With the Compose databases running:

```powershell
Set-Location backend
npm test
npm run test:cov
npm run lint
npm run build
```

```powershell
Set-Location frontend
npm test
npm run lint
npm run build
```

The backend test setup applies migrations to the test database before running tests and clears its tables between tests.

## AI session record

The `prompts/` directory is reserved for unedited AI-session exports. Save the planning and implementation chat exports there after exporting them from the chat tool; no transcript has been fabricated or summarized in this repository.
