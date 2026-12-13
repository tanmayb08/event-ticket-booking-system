# Book My Seat

Book My Seat is a full-stack event ticket booking application. Browse and search upcoming events, reserve seats, manage bookings, and administer event listings.

**Live application:** [Book My Seat](https://event-ticket-booking-system-1-9kua.onrender.com/)

## Features

- Register and sign in with JWT authentication
- Browse and search upcoming events by name, venue, category, dates, and price
- Book tickets with seat availability and price snapshots
- View and cancel your bookings
- Admin event creation, editing, deletion, and capacity management
- Transactional seat reservation and cancellation to prevent overselling

## Technology

| Area | Stack |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query |
| Backend | Node.js, TypeScript, Express, Zod |
| Database | PostgreSQL, Prisma |
| Authentication | JWT, bcrypt |
| Testing | Jest, Supertest, Vitest, React Testing Library |
| Deployment | Render |

## Architecture

- `frontend/` contains the single-page application and API-facing UI.
- `backend/src/modules/` contains the auth, events, and bookings modules.
- Modules separate routes/controllers from services and persistence repositories.
- Prisma models and migrations are in `backend/prisma/`.
- Backend unit and integration tests are in `backend/tests/`.

## Run locally

### Prerequisites

- Node.js 20.19 or newer
- npm
- Docker Compose v2

### Start PostgreSQL

From the repository root:

```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
docker compose up -d
```

Set strong local values for `JWT_SECRET` and `ADMIN_PASSWORD` in `backend\.env`. The Compose configuration creates development and test databases.

### Start the backend

```powershell
Set-Location backend
npm install
npm run migrate
npm run seed
npm run dev
```

The API listens on `http://localhost:3000` by default. Check `http://localhost:3000/api/health` for service health.

### Start the frontend

In another terminal:

```powershell
Set-Location frontend
npm install
npm run dev
```

Vite prints the local application URL, normally `http://localhost:5173`.

## Configuration

Use the example files as templates. Never commit `.env` files or put production credentials in source control.

| Variable | Description |
|---|---|
| `DATABASE_URL` | Runtime PostgreSQL connection |
| `DIRECT_URL` | Direct PostgreSQL connection used by Prisma migrations |
| `TEST_DATABASE_URL` | Test database connection |
| `TEST_DIRECT_URL` | Direct test database connection |
| `JWT_SECRET` | Secret used to sign access tokens |
| `JWT_EXPIRES_IN` | Access-token lifetime; defaults to `1h` |
| `ADMIN_EMAIL` | Email for the seeded administrator |
| `ADMIN_PASSWORD` | Password for the seeded administrator |
| `PORT` | Backend port; defaults to `3000` |
| `CORS_ORIGIN` | Allowed frontend origin |
| `VITE_API_URL` | Frontend API base URL |

## API

All endpoints are prefixed with `/api`. Event listing/search and booking endpoints require a valid bearer token. Event administration endpoints require an admin token.

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/health` | Health check |
| `POST` | `/auth/register` | Register a user |
| `POST` | `/auth/login` | Sign in |
| `GET` | `/events` | List upcoming events |
| `GET` | `/events/search` | Search upcoming events |
| `POST` | `/events` | Create an event (admin) |
| `PUT` | `/events/:id` | Update an event (admin) |
| `DELETE` | `/events/:id` | Delete an event (admin; only if it has no bookings) |
| `POST` | `/events/:id/add-seats` | Increase event capacity (admin) |
| `POST` | `/events/:id/book` | Book tickets |
| `GET` | `/bookings/me` | List the signed-in user's bookings |
| `POST` | `/bookings/:id/cancel` | Cancel an owned booking |

Search accepts `q`, `venue`, `category`, `from`, `to`, `minPrice`, `maxPrice`, `page`, and `limit`. Prices are integer cents. Categories are `CONCERT`, `CONFERENCE`, `SPORTS`, and `THEATRE`.

## Booking and event rules

- Event creation rejects events at or before the current time.
- An event is considered started when `dateTime <= now`.
- Booking ticket counts must be positive integers. Insufficient seats, booking a started event, and cancelling after an event starts return `422`.
- Only the booking owner can cancel; administrators cannot cancel another user's booking.
- Booking prices are stored as a snapshot in integer cents.
- Seat reservation and cancellation use database transactions and conditional updates to avoid overselling or restoring seats twice.
- Event search filters combine with AND semantics; name and venue matching are case-insensitive partial matches.

## Tests and quality checks

Run the backend checks with the local databases available:

```powershell
Set-Location backend
npm test
npm run test:cov
npm run lint
npm run build
```

Run frontend checks:

```powershell
Set-Location frontend
npm test
npm run lint
npm run build
```

Backend integration tests apply pending migrations to the test database and reset test data between tests.

## Deployment

The live frontend is hosted on [Render](https://event-ticket-booking-system-1-9kua.onrender.com/). The API is available at [event-ticket-booking-system-ui39.onrender.com](https://event-ticket-booking-system-ui39.onrender.com/); its health endpoint is `/api/health`.

The Render configuration uses the existing PostgreSQL database and applies migrations before starting the API. Production configuration, including seeded-admin credentials, belongs in the Render environment settings, not in this README or the repository.

**Demo access:** You can create an account to access the User side. For Admin credentials use mail: admin@bookmyseat.com password: admin.bookmyseat@123  Do not publish passwords or personal account credentials in this public README. Credentials shared in chat should be rotated before further use.

## AI assistance

GitHub Copilot in VS Code assisted with project scaffolding, implementation, test authoring, troubleshooting, and documentation. Review generated changes and verify behavior before relying on them; the project owner is responsible for understanding and validating the submitted code. Conversation exports may be added to `prompts/` where appropriate, with secrets and personal information redacted.
