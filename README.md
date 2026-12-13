# EventHub

[![CI](https://github.com/subrata-bauri/eventhub/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/subrata-bauri/eventhub/actions/workflows/ci.yml)

**Live demo:** https://eventhub-psi-neon.vercel.app
  (Backend runs on Render's free plan, so the first request may take up to a minute.)
  Demo login: `user@eventhub.com` / `User123`, admin `admin@eventhub.com` / `Admin123`

EventHub is a full-stack event ticket booking system. The repository is organized
with separate `backend/` and `frontend/` directories. The backend provides
authentication, event management, ticket booking and booking history; the
frontend provides registration, login, protected navigation, event discovery,
search, ticket booking, booking management and administrator event controls.

## Stack

- Backend: Node.js, Express, TypeScript, Prisma
- Frontend: React, HTML5, CSS3, Tailwind CSS
- Database: PostgreSQL
- Testing: Vitest, Supertest, and React Testing Library

The backend provides registration and login, JWT-protected event management
and booking endpoints, plus a minimal Express health check.

## Backend development

Use Node.js 22.12 or newer and PostgreSQL 13 or newer.

Event HTTP endpoints are registered in `backend/src/routes/events.ts`.
Request and search validation lives in `backend/src/events/validation.ts`;
event queries and management operations are in
`backend/src/events/management.ts`; booking's seat update and booking insert
stay together in the transaction in `backend/src/events/booking.ts`.
`backend/src/events/serializers.ts` defines Prisma selections and formats
monetary values for API responses.

```powershell
cd backend
npm install
Copy-Item .env.example .env
npm run db:generate
npm run db:migrate:dev
npm run dev
```

Available commands:

```powershell
npm run build
npm start
npm test
npm run test:watch
npm run typecheck
```

## Database

The Prisma schema is in `backend/prisma/schema.prisma`. Configure PostgreSQL
databases in `backend/.env`: `eventhub_dev` for development and `eventhub_test`
for tests. `SHADOW_DATABASE_URL` is optional; when set, it points Prisma's
development migration checks at a dedicated shadow database. When omitted,
Prisma creates its temporary shadow database itself, so the database user must
have permission to create databases. Set `DATABASE_URL` for Prisma commands
and update the example credentials before running migrations.

```powershell
npm run db:validate
npm run db:generate
npm run db:migrate:dev
npm run db:seed
npm run db:migrate:test
```

`npm run db:seed` uses `DATABASE_URL` and can be safely rerun. It creates or
updates four demo accounts, 18 events, and their related bookings without
duplicating them. It includes past and future dates, a sold-out event, and both
confirmed and cancelled bookings. Seeded passwords are hashed before storage.
The demo credentials are:

| Role | Email | Password |
| --- | --- | --- |
| Administrator | `admin@eventhub.com` | `Admin123` |
| Customer | `user@eventhub.com` | `User123` |

These readable credentials are for local development and evaluation only.
Change or remove them before deploying, and do not run the seed against a
production database.

The seed data includes events across music, sports, comedy, technology,
classical music, theatre, food and drink, family, nightlife, arts and culture,
and film. Some events are in the past, and one upcoming event is intentionally
sold out. Booking totals use the ticket price at booking time; available seats
are calculated from the event's demo capacity minus its confirmed bookings.

The development and test Prisma configurations use different connection
variables. `db:migrate:test` applies migrations only to `TEST_DATABASE_URL`;
Vitest also maps `TEST_DATABASE_URL` to `DATABASE_URL` in the test process so
database-backed tests cannot silently fall back to the development URL. Never
point the test URL at a production or development database.

After configuring and migrating the test database, run the suite with
`npm test`.

## Frontend development

The React and TypeScript frontend uses Vite, Tailwind CSS and Vitest with React
Testing Library.

```powershell
cd frontend
npm install
npm run dev
```

In another terminal, start the backend on port `3000`. The Vite development
server proxies `/api` requests to it. Run `npm test`, `npm run typecheck`, and
`npm run build` from `frontend/` to verify the UI.

The access token is held in React memory and sent as a bearer token for
authenticated API requests. It is not written to browser storage; refreshing
the page ends the session and requires another sign-in.

## Test Report

Latest backend verification: **2026-12-13**. The frontend results below are
from its previously recorded coverage run on **2026-12-12**.

| Suite | Command (run from its directory) | Passed | Failed | Skipped |
| --- | --- | ---: | ---: | ---: |
| Backend | `npm run test:coverage -- --testTimeout=20000` | 91 | 0 | 0 |
| Frontend | `npm run test:coverage` | 33 | 0 | 0 |

| Coverage | Backend | Frontend |
| --- | ---: | ---: |
| Statements | 85.13% | 88.11% |
| Branches | 76.26% | 82.74% |
| Functions | 96.36% | 89.17% |
| Lines | 85.10% | 88.47% |

The backend refactor verification also passed `npm run typecheck` and
`npm run build`. The backend suite was run with a 20-second per-test timeout.
See the [audit report](reports/audit-report.md) for captured Vitest output and
coverage details.

The schema uses PostgreSQL UUIDs for IDs, exact `DECIMAL(12,2)` amounts with
currency codes, and timezone-aware timestamps. A booking stores its own total
and currency so later event price changes cannot alter booking history. Event
removal is represented by `deletedAt`; booking foreign keys also restrict
physical deletion. Passwords are represented by `passwordHash`, not plaintext.
Database checks enforce nonnegative prices and seat counts, positive ticket
counts, and three-letter uppercase currency codes.

## User registration

`POST /api/auth/register` accepts an email and password. Email addresses are
trimmed and normalized to lowercase; passwords are hashed with Node.js
`scrypt` before persistence and are never returned. Registration accepts only
email and password fields and always assigns the regular-user role.

## Login and tokens

`POST /api/auth/login` returns a signed HS256 bearer token that expires after
15 minutes. Set `JWT_SECRET` in the ignored `backend/.env` to at least 32 random
bytes; for example, generate a value with:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```


## Event management

All event routes require a bearer token. Any authenticated user can list
upcoming, active events with `GET /api/events`, or search active events with
`GET /api/events/search`. Creating, updating, and archiving events requires the
administrator role:

- `POST /api/events` creates an event and returns `201`.
- `PUT /api/events/:id` replaces an event's details and returns `200`.
- `DELETE /api/events/:id` archives an event and returns `204`; bookings and
  their historical prices remain intact.
- `GET /api/events/search` accepts optional `name`, `venue`, and `category`
  partial text filters, plus `startDate`, `endDate`, `minPrice`, and `maxPrice`.
- `POST /api/events/:id/book` books tickets for the authenticated user and
  returns `201`. Its JSON body is `{ "tickets": 2 }`.
- `POST /api/events/:id/add-seats` adds seats to an event; only administrators
  can use it. Its JSON body is `{ "seats": 50 }`, and it returns the updated
  event with `200`.

Event payloads include `code`, `name`, `venue`, `category`, `startsAt`,
`ticketPrice`, `currencyCode`, and `availableSeats`. Events may also include an
optional `imageUrl` using HTTP or HTTPS; the frontend displays a local fallback
when no image is configured or the image cannot be loaded. `startsAt` must be
an ISO 8601 date-time with a timezone. Event codes are normalized to uppercase
and enforced as unique by PostgreSQL. Prices are returned as decimal strings
with two fractional digits. Search text matching is case-insensitive; date-only
range boundaries use inclusive UTC calendar days, and prices accept nonnegative
amounts with up to two decimal places. Search filters combine in the database.
Invalid ranges return `400`; a valid search with no matches returns `200` and
an empty array.

The administrator event page uses a responsive table and derives its event
count, upcoming event count, upcoming available seats, and sold-out upcoming
event count from the fetched event list. Administrators can set or change an
event image URL in the create and edit dialogs.

Booking requires a positive whole-number ticket quantity, an event that has
not started, and enough available seats. A successful booking stores the
current event price as its own total, so later price changes do not affect
booking history. Seat decrement and booking creation run in one database
transaction; the conditional seat update prevents concurrent requests from
booking more tickets than remain. Invalid quantities and started events return
`400`, insufficient seats return `409`, and nonexistent events return `404`.

Seat additions require a positive whole number. The database applies each
addition atomically and rejects changes that would exceed the supported
integer seat-count limit; invalid requests and missing events do not change the
stored count.

## User bookings

Both booking endpoints require authentication:

- `GET /api/bookings/me` returns only the logged-in user's bookings, including
  their stored total, status, booking time, and event details.
- `POST /api/bookings/:id/cancel` cancels the caller's confirmed booking before
  its event starts. The booking remains in the database with `CANCELLED`
  status, and its tickets are returned to the event's available seats.

Cancellation changes the booking status and restores seats in one transaction.
The status update is conditional on the booking still being confirmed and the
event not having started, so concurrent or repeated requests cannot restore
the same tickets more than once. A different user cannot cancel the booking.

## Screenshots

### Login and registration

**Login**

![EventHub login page with an empty sign-in form](screenshots/login.png)

**Registration**

![EventHub registration page with an empty account creation form](screenshots/registration.png)

### Event discovery and bookings

**Event dashboard**

![Upcoming events dashboard with event photos, ticket prices, and seat availability](screenshots/event-dashboard.png)

**Search and filters**

![Event search results filtered by date range and a maximum ticket price of $70](screenshots/event-search-and-filters.png)

**Ticket booking**

![Ticket booking form showing two tickets to Northwest Indie Nights and a $96 total](screenshots/ticket-booking.png)

**My bookings**

![My Bookings page showing confirmed and cancelled reservations](screenshots/my-bookings.png)

### Event administration

**Admin dashboard**

![Administrator dashboard with four KPI cards and the event management table](screenshots/admin-dashboard.png)

**Add event**

![Create an event dialog with event details and an optional image URL field](screenshots/admin-add-event.png)

**Edit event**

![Edit event details dialog populated with a seeded event](screenshots/admin-edit-event.png)

**Add seats**

![Inline Add Seats form showing a 25-seat addition ready to confirm](screenshots/admin-add-seats.png)

### Mobile responsive view

<img src="screenshots/mobile-responsive.png" alt="Mobile administrator dashboard with navigation, KPI cards, and a stacked event row" width="390">

## TDD approach

Work on one feature at a time: write a focused test and run it to confirm it
fails for the expected reason, implement the smallest change that makes it pass,
then refactor where useful. Run the relevant tests and type checks before
committing each small, descriptive change.

## Project directories

- `backend/`: Express API, Prisma dependency, and backend tests
- `frontend/`: React application and frontend tests
- `reports/`: test reports
- `screenshots/`: application screenshots
- `prompts/`: AI conversation history

## My AI Usage

I used GitHub Copilot in VS Code as a coding and debugging partner. It helped me
set up the project, work through the backend and frontend features, prepare seed
data, and refine the interfaces. I set the requirements and boundaries: for
example, I wanted separate development and test databases, booking history
preserved when events are removed, and no administrator self-registration.

I kept to a feature-by-feature TDD workflow. I asked Copilot to write a focused
test first, run it to confirm the expected failure, then implement the smallest
change and rerun the tests. I reviewed results against my requirements, asked
for actual test output, and used type checks, builds, database checks, and
browser validation as additional evidence instead of accepting a claim that
something worked.

I also made changes when a result did not meet the requirements. After seeing
that the admin event table overflowed, I asked for a responsive stacked mobile
layout, compact icon actions, and wrapped text rather than hiding or scrolling
past information. I kept the admin scope limited to event management and asked
that the customer flows use real backend data.

This project shaped my workflow around small, testable changes: Copilot helped
with implementation and debugging, while the tests and explicit product
decisions guided what to build and when a change was ready.
