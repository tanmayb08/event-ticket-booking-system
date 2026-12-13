# Event Ticket Booking System: Phase-wise Build Plan

**Stack:** React + Vite + TypeScript + Tailwind | Node.js + TypeScript + Express | Jest + Supertest | PostgreSQL (Neon) via Prisma | JWT + bcrypt | Zod

**Approach:** TDD (Red → Green → Refactor) on the backend, small frequent commits, AI co-author trailer on every AI-assisted commit, raw AI chat exports saved in `prompts/`.

---

## 0. Ground Rules (apply to every phase)

### Commit rules
- Commit after every Red, Green and Refactor step.
- Message format: `test: ...`, `feat: ...`, `refactor: ...`, `fix: ...`, `docs: ...`, `chore: ...`.
- If AI helped, add two blank lines and the trailer at the end:

```
feat: reject duplicate event code with 409

Used AI to draft the test cases, then wrote the service logic myself.


Co-authored-by: <AI Tool Name> <AI@users.noreply.github.com>
```

### AI history rules (mandatory in the spec)
- Create `prompts/` on day one.
- After every AI session, save the **raw export** (`.md`, `.json`, `.jsonl`, `.txt`) or a public share link.
- Never summarise or edit. You may only redact secrets, personal info and local paths.
- Include **this planning chat** as well.
- Keep a running note of how AI helped (feeds the "My AI Usage" README section).

### Definition of Done (per feature)
- [ ] Failing test written first and committed
- [ ] Implementation passes the test
- [ ] Refactored, with no duplicated logic
- [ ] Lint and type-check clean
- [ ] Coverage did not drop
- [ ] Committed with a clear message (and trailer if AI was used)

---

## 1. Key Design Decisions (document in README)

| Topic | Decision |
|---|---|
| Admin creation | `register` never accepts a role. Admin created via `prisma/seed.ts` using `ADMIN_EMAIL` / `ADMIN_PASSWORD` env vars. |
| Money | Store price as integer cents (or `Decimal`). Never floats. |
| Time | Store UTC. Inject a `Clock` into services for deterministic "past event" tests. |
| Oversell protection | Atomic conditional update inside a transaction: `updateMany({ where: { id, seatsAvailable: { gte: n } }, data: { seatsAvailable: { decrement: n } } })`, then check `count === 1`. |
| Duplicate event code | DB unique constraint + map Prisma `P2002` to `409 Conflict`. |
| Delete event with bookings | Block with `409` (simple and safe). |
| Update event | Reject if new `totalSeats` is less than seats already booked. Capacity increases go through `add-seats`. |
| Booking price | Store `unitPrice` and `totalPrice` at booking time. |
| Auth errors | Same message for unknown email and wrong password. |
| Error format | `{ "error": { "code": "...", "message": "...", "details": [...] } }` everywhere. |
| Route order | Register `/events/search` before `/events/:id`. |
| Neon | `DATABASE_URL` = pooled URL (runtime), `DIRECT_URL` = direct URL (migrations). Separate Neon branch for tests. |

### HTTP status mapping

| Situation | Status |
|---|---|
| Validation failure | 400 |
| Missing or invalid token | 401 |
| Not admin / not booking owner | 403 |
| Event or booking not found | 404 |
| Duplicate email or event code, already cancelled, event has bookings | 409 |
| Not enough seats, past event, cancel after start | 422 (or 409, but be consistent) |

---

## 2. Module Breakdown

### Backend

```
backend/
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
├── src/
│   ├── config/
│   │   ├── env.ts              # validated env (Zod)
│   │   └── prisma.ts           # PrismaClient singleton
│   ├── shared/
│   │   ├── errors/             # AppError, NotFound, Conflict, Forbidden...
│   │   ├── middleware/         # authenticate, requireAdmin, validate, errorHandler
│   │   ├── clock.ts            # Clock interface + SystemClock
│   │   └── types.ts
│   ├── modules/
│   │   ├── auth/               # routes, controller, service, schemas
│   │   ├── users/              # user.repository (interface + Prisma impl)
│   │   ├── events/             # routes, controller, service, repository, schemas
│   │   └── bookings/           # routes, controller, service, repository, schemas
│   ├── app.ts                  # builds Express app (no listen)
│   └── server.ts               # listen only
└── tests/
    ├── unit/                   # services with fake repositories
    ├── integration/            # Supertest against real Postgres
    └── helpers/                # db reset, factories, token helpers
```

| Module | Responsibility |
|---|---|
| `config` | Env validation, Prisma client |
| `shared` | Errors, middleware, clock, validation helper |
| `auth` | Register, login, JWT issue/verify, password hashing |
| `users` | User persistence |
| `events` | Event CRUD, search, add-seats |
| `bookings` | Book, cancel, list my bookings |

### Frontend

```
frontend/src/
├── api/            # axios/fetch client, token interceptor, per-module API fns
├── auth/           # AuthContext, ProtectedRoute, AdminRoute, useAuth
├── events/         # EventCard, EventGrid, SearchFilters, BookModal, hooks
├── bookings/       # BookingList, BookingCard, CancelDialog, hooks
├── admin/          # EventForm, AddSeatsModal, DeleteConfirm, AdminEventsTable
├── components/     # Button, Input, Modal, Badge, Toast, Skeleton, Navbar, EmptyState
├── pages/          # Login, Register, Home, MyBookings, AdminDashboard, NotFound
├── lib/            # formatters (currency, date), constants
└── main.tsx / App.tsx
```

---

## Phase 1: Project Setup

**Goal:** A running skeleton: backend with a tested health endpoint, DB connected, frontend booting, tooling ready.

**Estimated effort:** 0.5 day

### Tasks

**1.1 Repository**
- [ ] Create a **new** repo (first commit must be after you received the assessment)
- [ ] `.gitignore` (node_modules, .env, dist, coverage)
- [ ] Root `README.md` stub, `prompts/` folder with a `.gitkeep`
- [ ] Save this planning chat into `prompts/`
- [ ] First commit: `chore: initial commit`

**1.2 Backend scaffold**
- [ ] `npm init`, install: `express`, `zod`, `bcrypt`, `jsonwebtoken`, `cors`, `helmet`, `dotenv`, `@prisma/client`
- [ ] Dev deps: `typescript`, `ts-node-dev` (or `tsx`), `prisma`, `jest`, `ts-jest`, `supertest`, `@types/*`, `eslint`, `prettier`
- [ ] `tsconfig.json` (strict mode on)
- [ ] `jest.config.ts` with coverage thresholds (e.g. 85% on services)
- [ ] ESLint + Prettier config
- [ ] `app.ts` / `server.ts` split

**1.3 Database**
- [ ] `docker-compose.yml` with Postgres (dev DB and test DB)
- [ ] `.env.example`: `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `PORT`, `CORS_ORIGIN`
- [ ] `schema.prisma` with `directUrl`
- [ ] First migration: `init`

**Schema**

```prisma
enum Role { USER ADMIN }
enum BookingStatus { CONFIRMED CANCELLED }

model User {
  id           String    @id @default(uuid())
  name         String
  email        String    @unique
  passwordHash String
  role         Role      @default(USER)
  createdAt    DateTime  @default(now())
  bookings     Booking[]
}

model Event {
  id             String    @id @default(uuid())
  code           String    @unique
  name           String
  venue          String
  category       String          // or enum: CONCERT, CONFERENCE, SPORTS, THEATRE
  dateTime       DateTime
  priceCents     Int
  totalSeats     Int
  seatsAvailable Int
  createdAt      DateTime  @default(now())
  updatedAt      DateTime  @updatedAt
  bookings       Booking[]

  @@index([dateTime])
  @@index([category])
}

model Booking {
  id             String         @id @default(uuid())
  userId         String
  eventId        String
  tickets        Int
  unitPriceCents Int
  totalPriceCents Int
  status         BookingStatus  @default(CONFIRMED)
  bookedAt       DateTime       @default(now())
  cancelledAt    DateTime?
  user           User           @relation(fields: [userId], references: [id])
  event          Event          @relation(fields: [eventId], references: [id])

  @@index([userId])
  @@index([eventId])
}
```

**1.4 First TDD cycle**
- [ ] Red: `test: add failing health check test` (`GET /api/health` returns 200 `{ status: "ok" }`)
- [ ] Green: `feat: add health endpoint`

**1.5 Test infrastructure**
- [ ] `tests/helpers/db.ts`: truncate all tables between tests
- [ ] `globalSetup` runs migrations against the test DB
- [ ] Factories: `createUser`, `createEvent`, `createBooking`
- [ ] `authHeader(user)` helper to mint tokens

**1.6 Frontend scaffold**
- [ ] `npm create vite@latest` (React + TS)
- [ ] Tailwind setup, React Router, TanStack Query (optional), Vitest + React Testing Library
- [ ] Folder structure above, `.env.example` with `VITE_API_URL`

**1.7 Scripts**
- Backend: `dev`, `build`, `start`, `test`, `test:cov`, `lint`, `migrate`, `seed`
- Frontend: `dev`, `build`, `test`, `lint`

### Exit criteria
- `docker compose up -d` then `npm test` passes (health test green)
- Frontend shows a placeholder page
- Prisma migration applied
- Everything committed, `prompts/` started

---

## Phase 2: Authentication (TDD)

**Goal:** Register, login, JWT middleware, and an admin guard. Fully tested.
**Status: Complete**

**Estimated effort:** 1 day

### Endpoints
| Method | Path | Body | Success |
|---|---|---|---|
| POST | `/api/auth/register` | `{ name, email, password }` | 201 `{ user, token }` |
| POST | `/api/auth/login` | `{ email, password }` | 200 `{ user, token }` |

### Test list (write these first, in this order)

**Register**
1. Registers a valid user, returns 201, user without `passwordHash`
2. Stored password is a bcrypt hash, not plaintext
3. New user always has role `USER`, even if the body sends `role: "ADMIN"`
4. Rejects invalid email (400)
5. Rejects short password (400), e.g. under 8 chars
6. Rejects missing name (400)
7. Rejects duplicate email (409), case-insensitive (normalise to lowercase)

**Login**
8. Returns token for correct credentials
9. Wrong password gives 401
10. Unknown email gives 401 with the **same message** as wrong password
11. Token payload contains `sub` (user id) and `role`; expiry is set

**Middleware**
12. `authenticate`: no header gives 401
13. Malformed header gives 401
14. Invalid signature gives 401
15. Expired token gives 401 (use a short-lived token or a fake clock)
16. Valid token attaches `req.user`
17. `requireAdmin`: USER gets 403, ADMIN passes

### Implementation order
- [x] `AppError` hierarchy + global `errorHandler` (with its own tests)
- [x] `validate(schema)` middleware (Zod)
- [x] `UserRepository` interface + Prisma implementation
- [x] `AuthService` (takes `UserRepository`, `PasswordHasher`, `TokenService` through the constructor)
- [x] Controller + routes
- [x] `authenticate` and `requireAdmin` middleware
- [x] `prisma/seed.ts` creating the admin from env

### Exit criteria
- [x] All 17 tests green, auth module coverage at or above 90%
- [x] Seed script creates an admin; login as admin returns role `ADMIN`
- [x] No password hash ever appears in a response

---

## Phase 3: Events (TDD)

**Goal:** Admin event management, public listing, search, add-seats.
**Status: Complete**

**Estimated effort:** 1.5 days

### Endpoints
| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/api/events` | Admin | 201, validates all fields |
| GET | `/api/events` | Auth | Upcoming only, sorted by `dateTime` asc |
| GET | `/api/events/search` | Auth | Filters below |
| PUT | `/api/events/:id` | Admin | Partial or full update |
| DELETE | `/api/events/:id` | Admin | 204; 409 if bookings exist |
| POST | `/api/events/:id/add-seats` | Admin | `{ seats: 50 }` |

> Register `/events/search` **before** `/events/:id`.

**Search query params:** `q` (name), `venue`, `category`, `from`, `to` (ISO dates), `minPrice`, `maxPrice`, optional `page`, `limit`.

### Test list

**Create**
1. Admin creates event, 201, `seatsAvailable === totalSeats`
2. Normal user gets 403, anonymous gets 401
3. Duplicate `code` gets 409 with a clear message
4. Validation: missing fields, negative price, `totalSeats` under 1 (non-integer too), invalid date, unknown category (all 400)
5. Allows or rejects a past `dateTime` (**pick one and document it**; rejecting is cleaner)

**List**
6. Returns only upcoming events
7. Sorted by date ascending
8. Excludes past events (uses injected `Clock`)

**Search**
9. By name (case-insensitive, partial)
10. By venue
11. By category
12. By date range (`from` only, `to` only, both)
13. By price range (`minPrice`, `maxPrice`)
14. Combined filters work together (AND)
15. No matches returns an empty array, not an error
16. Invalid range (`from > to`, `minPrice > maxPrice`) gives 400

**Update**
17. Admin updates fields
18. Changing `code` to one used by **another** event gives 409; keeping its own code is fine
19. Cannot lower `totalSeats` below booked count (422)
20. `seatsAvailable` stays consistent with `totalSeats` (recompute from booked count)
21. Unknown id gives 404; non-admin gives 403

**Delete**
22. Admin deletes an event with no bookings, 204
23. Event with bookings gives 409
24. Unknown id gives 404

**Add seats**
25. `seats` is a positive integer; `0`, negatives, decimals and strings give 400
26. Increases both `totalSeats` and `seatsAvailable` by `n`
27. Admin only
28. Unknown event gives 404

### Implementation order
- [x] Zod schemas (`createEventSchema`, `updateEventSchema`, `searchQuerySchema`, `addSeatsSchema`)
- [x] `EventRepository` interface + Prisma implementation (`create`, `findById`, `findUpcoming`, `search`, `update`, `delete`, `incrementSeats`, `countBookings`)
- [x] `EventService` with unit tests using a fake repository
- [x] Controller + routes + integration tests
- [x] Map Prisma `P2002` to `ConflictError`
- [x] Use `Clock` in service for "upcoming" logic

### Exit criteria
- [x] All tests green, events module coverage at or above 90%
- [x] Search combinations verified
- [x] API behavior verified through unit and integration tests

---

## Phase 4: Bookings (TDD)

**Goal:** The core business logic: booking, cancelling, history, with no overselling.
**Status: Complete**

**Estimated effort:** 1.5 days (most test-heavy phase)

### Endpoints
| Method | Path | Body | Success |
|---|---|---|---|
| POST | `/api/events/:id/book` | `{ tickets: 2 }` | 201 booking |
| GET | `/api/bookings/me` | | 200 list with event details |
| POST | `/api/bookings/:id/cancel` | | 200 updated booking |

### Test list

**Book: validation**
1. `tickets: 2` succeeds, seats reduce by 2
2. `tickets: 0` rejected (400), seats unchanged
3. Negative rejected, seats unchanged
4. `1.5` rejected
5. `"2"` (string) and `null`, missing field rejected
6. `tickets > seatsAvailable` rejected, seats unchanged
7. `tickets === seatsAvailable` succeeds, seats become 0
8. Booking a sold-out event rejected

**Book: rules**
9. Past event rejected (via `Clock`)
10. Event starting exactly "now" is treated as started (define the boundary and test it)
11. Unknown event gives 404
12. Unauthenticated gives 401
13. Booking stores `userId`, `eventId`, `tickets`, `unitPrice`, `totalPrice = unit × tickets`, `bookedAt`, `status = CONFIRMED`
14. Later price change does **not** change old bookings' stored prices

**Cancel**
15. Owner cancels, status becomes `CANCELLED`, `cancelledAt` set
16. Seats restored by the booked ticket count
17. Another user gets 403, seats unchanged
18. Admin who is not the owner also gets 403 (spec: only the user who made it)
19. Already cancelled gives 409, seats not restored twice
20. Event already started gives 422, status unchanged
21. Unknown booking gives 404

**My bookings**
22. Returns only the caller's bookings
23. Includes event details (name, venue, dateTime, code)
24. Includes both confirmed and cancelled, newest first
25. Includes a `canCancel` flag (confirmed and event not started), computed server-side with the `Clock`

**Concurrency and consistency**
26. 10 parallel requests for the last 5 seats (1 ticket each) gives exactly 5 successes, 5 failures, `seatsAvailable === 0`
27. Parallel double-cancel of the same booking restores seats only once
28. Book then cancel then seats equal the original value

### Implementation notes
- Book inside `prisma.$transaction`:
  1. Load event, validate not started
  2. `updateMany` with `seatsAvailable >= tickets` guard
  3. If `count === 0` then throw "not enough seats"
  4. Create booking with price snapshot
- Cancel inside a transaction:
  1. `updateMany` booking `where { id, status: CONFIRMED }` to `CANCELLED`
  2. If `count === 0` then 409
  3. Increment event seats
- Keep `BookingService` free of Prisma. Put the transaction behind a repository or unit-of-work interface so unit tests can use fakes.

### Exit criteria
- [x] 28 tests green, bookings module coverage at or above 90%
- [x] Concurrency test passes repeatedly (run it 10 times to check for flakiness)
- [x] Manual Postman or curl run of the full flow works

---

## Phase 5: Frontend

**Goal:** A polished, responsive SPA covering all spec'd functionality.

**Estimated effort:** 3 days

### Step-by-step order

**5.1 Foundations (0.5 day)**
- [x] Tailwind theme (colours, fonts, spacing), dark-friendly palette optional
- [x] Shared components: `Button`, `Input`, `Select`, `Modal`, `Badge`, `Skeleton`, `EmptyState`, `Toast`
- [x] API client with base URL and `Authorization` interceptor; auto-logout on 401
- [x] `AuthContext`: token in `localStorage`, `login`, `logout`, `user`, `isAdmin`
- [x] `ProtectedRoute` and `AdminRoute`
- [x] Navbar (responsive, hamburger on mobile)

**5.2 Auth pages (0.5 day)**
- [x] Register and Login forms with inline validation and server error display
- [x] Redirect after login, redirect-back for protected pages

**5.3 Events dashboard (0.75 day)**
- [x] Event card grid: name, category badge, venue, date/time, price, **seats left** indicator (green, amber under 10, red "Sold out")
- [x] Search bar + filter panel: category, venue, date range, price range, clear button
- [x] Debounced search, URL query params sync
- [x] Skeleton loaders, empty state, error state with retry

**5.4 Booking (0.5 day)**
- [x] "Book" button opens modal with ticket counter (min 1, max `seatsAvailable`), live total price
- [x] Button **disabled** if sold out or event started, with tooltip or label ("Sold out" / "Started")
- [x] Success toast, refresh event data, handle race errors (seats taken meanwhile)

**5.5 My Bookings (0.25 day)**
- [x] List with event info, tickets, total, status badge, booked-at
- [x] "Cancel" button only when `canCancel`, with a confirmation dialog
- [x] Empty state linking to events

**5.6 Admin UI (0.5 day)**
- [x] Admin dashboard visible only to admins
- [x] Event form (create and edit), shows field-level errors including duplicate code
- [x] Delete with confirmation, shows the 409 message if bookings exist
- [x] "Add seats" modal
- [x] Events table with actions

**5.7 UX polish (0.5 day)**
- [x] Responsive checks at 375px, 768px and 1280px
- [x] Keyboard focus, labels, aria attributes on modals
- [x] Consistent toasts for all mutations
- [x] Page titles, 404 page

**5.8 Frontend tests (0.25 day)**
- [x] A few Vitest + RTL tests: login form validation, `BookModal` counter limits, Book button disabled states, Cancel visibility

### Exit criteria
- [x] Full user journey works against the real API: register, login, search, book, view, cancel
- [x] Full admin journey works: create, edit, add seats, delete
- [x] No console errors; layout holds on mobile

---

## Phase 6: Polish and Deliverables

**Goal:** Clean code, deployment, README, and everything the spec lists.

**Estimated effort:** 1.5 days

### 6.1 Code quality
- [ ] Refactor pass: remove duplication, check SOLID (services depend on interfaces; controllers thin)
- [ ] JSDoc on services and public functions; comments explain **why**, not what
- [ ] Consistent naming, no dead code, no `any`
- [ ] Global error handler returns the standard error shape for every failure
- [ ] Security: `helmet`, `cors` with allowed origin only, `express-rate-limit` (stricter on auth routes), JSON body size limit
- [ ] Optional: request logging (`morgan` or `pino`)

### 6.2 Test report
- [ ] `npm run test:cov` output saved (screenshot or text) into README
- [ ] Optionally commit `coverage/lcov-report` summary or a test results file
- [ ] Note total tests and coverage by module

### 6.3 Deployment (brownie points)
- [ ] **Neon:** create project, copy pooled and direct URLs, run `prisma migrate deploy`, run seed
- [ ] **Backend on Render / Railway / Fly.io:** set env vars, build command `npm run build`, start command `npm start`, run migrations on deploy
- [ ] **Frontend on Vercel / Netlify:** set `VITE_API_URL`, add SPA rewrite so all routes serve `index.html`
- [ ] Set `CORS_ORIGIN` to the frontend URL
- [ ] Smoke test the live site end to end
- [ ] README note: first request may be slow (free tier cold start + Neon scale-to-zero)
- [ ] Seed a demo admin account and share credentials in the README (demo only)

### 6.4 Screenshots
Capture: login, register, event dashboard, search/filters, book modal, my bookings, admin dashboard, mobile view.

### 6.5 README structure

```
# Event Ticket Booking System
1. Overview and features
2. Tech stack
3. Architecture (layers + module diagram)
4. Prerequisites
5. Local setup
   - Clone, env files
   - Start Postgres (docker compose)
   - Backend: install, migrate, seed, run
   - Frontend: install, run
6. Environment variables (table)
7. API reference (endpoint table + sample requests/responses + error format)
8. Business rules and design decisions (Section 1 of this plan)
9. Testing (how to run, TDD approach, coverage report)
10. Screenshots
11. Live demo link + demo credentials
12. My AI Usage   <-- mandatory
13. Future improvements
```

### 6.6 "My AI Usage" section (mandatory)
Include:
- **Tools used:** e.g. Claude, Copilot, ChatGPT (be exact)
- **How I used them:** planning and architecture, boilerplate, generating test cases, debugging Prisma/Neon issues, README drafting. Be specific about what you wrote yourself vs. what AI drafted.
- **Reflection:** where AI saved time, where it was wrong and you corrected it, what you verified manually, what you would do differently.
- Mention that full history is in `prompts/`.

> Be ready to explain every line in the interview. Review everything the AI generates.

### 6.7 Final submission checklist
- [ ] Repo is **new**; first commit dated after receiving the assessment; no code reused from earlier katas
- [ ] Commit history shows Red → Green → Refactor
- [ ] **Every AI-assisted commit has the `Co-authored-by:` trailer**
- [ ] `prompts/` has the **unedited** exports of every session (including planning), with only secrets/paths redacted
- [ ] README has all items: explanation, setup, screenshots, My AI Usage, test report
- [ ] No secrets committed (`.env` ignored; check git history too)
- [ ] Fresh clone test: follow README on a clean folder, confirm it runs
- [ ] Submit via public GitHub link, **or** bundle:
  ```
  git bundle create <your-full-name>.bundle --all
  git bundle verify <your-full-name>.bundle
  ```

---

## 7. Suggested Timeline

| Day | Focus |
|---|---|
| 1 | Phase 1 (setup) + start Phase 2 |
| 2 | Finish Phase 2 (auth) + start Phase 3 |
| 3 | Finish Phase 3 (events) |
| 4 | Phase 4 (bookings + concurrency) |
| 5 | Phase 5.1 to 5.3 (foundations, auth pages, dashboard) |
| 6 | Phase 5.4 to 5.8 (booking, my bookings, admin, polish) |
| 7 | Phase 6 (refactor, deploy, README, screenshots, final checks) |

Compress if needed: build the backend in 3 days, frontend in 2, and polish in 1.

---

## 8. Risks and Mitigations

| Risk | Mitigation |
|---|---|
| Prisma migrations fail on Neon pooled URL | Use `directUrl` for migrations |
| Flaky tests from shared DB state | Truncate tables in `beforeEach`; run integration tests with `--runInBand` |
| Time-dependent tests break | Inject `Clock`; never call `new Date()` in services directly |
| Overselling under load | Atomic conditional update + concurrency test |
| Forgetting co-author trailers | Add a git commit template or a `commit-msg` reminder; review `git log` before submitting |
| Missing or edited AI history | Save every session right after it ends; never edit exports |
| Neon cold start on the demo | Note it in the README; hit the health endpoint before sharing the link |
| Scope creep in UI | Finish all required features first, then do the visual polish |

---

## 9. Quick Reference: Red-Green-Refactor Commit Pattern

```
test: add failing test for booking more tickets than available     (red)
feat: reject bookings that exceed seats available                  (green)
refactor: extract seat availability check into EventService        (refactor)
```
