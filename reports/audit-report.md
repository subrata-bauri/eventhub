# EventHub Application Audit

**Date:** 2026-12-13 (backend events refactor verification; broader application
audit performed 2026-12-12)

**Result:** The backend events refactor passed its complete test suite,
typecheck, and production build. The broader application audit and local
full-stack smoke tests below were performed on 2026-12-12. No application
behavior defect was reproduced during that audit.

## Latest test results

| Suite | Command (run from suite directory) | Passed | Failed | Skipped |
| --- | --- | ---: | ---: | ---: |
| Backend (2026-12-13) | `npm run test:coverage -- --testTimeout=20000` | 91 | 0 | 0 |
| Frontend (2026-12-12) | `npm run test:coverage` | 33 | 0 | 0 |

### Captured Vitest output

Backend:

```text
Test Files  13 passed (13)
Tests       91 passed (91)
Statements  : 85.13% ( 378/444 )
Branches    : 76.26% ( 257/337 )
Functions   : 96.36% ( 53/55 )
Lines       : 85.10% ( 377/443 )
```

Frontend:

```text
Test Files  5 passed (5)
Tests       33 passed (33)
Statements  : 88.11% ( 467/530 )
Branches    : 82.74% ( 307/371 )
Functions   : 89.17% ( 140/157 )
Lines       : 88.47% ( 453/512 )
```

The backend coverage run before the refactor reported 86 tests passed and one
timeout: the seed idempotency test exceeded Vitest's default 5-second test
timeout. After the refactor, the backend suite was rerun with
`--testTimeout=20000`; all 91 tests passed. Frontend coverage values remain from
the 2026-12-12 run.

Coverage includes backend `src/**/*.ts` other than generated Prisma code, and
frontend application TS/TSX excluding test and setup files. No coverage
threshold was configured. Backend `npm run typecheck` and `npm run build` both
passed after the refactor. The earlier database, lint, and browser verification
results below were not repeated as part of this backend refactor.

The event route now coordinates HTTP concerns while dedicated modules handle
event input/search validation (`backend/src/events/validation.ts`), event
management database operations (`management.ts`), ticket booking transactions
(`booking.ts`), and Prisma selections/response serialization (`serializers.ts`).

The first backend test invocation lacked `JWT_SECRET` and failed during
authentication setup. The complete suite passed when rerun with an ephemeral
test-only secret and the isolated test database URL. Neither value was written
to a project environment file. An isolated PostgreSQL cluster on port `55439`
was used; the regular PostgreSQL service was not modified. The temporary
cluster was stopped and removed after verification.

## Workflow review

- Backend integration tests exercise registration and login, password hashing,
  role checks, missing/invalid/expired tokens, event CRUD and duplicate event
  codes, database-backed search filters and validation, booking quantity and
  time rules, concurrency, stored booking prices, seat additions, user-scoped
  booking history, and cancellation ownership, timing, repeat requests, and
  concurrency.
- Frontend tests cover the authentication and protected-route behavior, event
  discovery and booking interactions, personal bookings and cancellation, and
  administrator event management.
- In a local browser against the running frontend, backend, and isolated
  database, registration and login succeeded. A combined category and price
  search returned the expected event. The administrator created and edited an
  event, added seats, and deleted it after the confirmation step. A customer
  booked two tickets at `$25.00` each; available seats changed from 15 to 13,
  and the booking showed the original `$50.00` total. Cancellation restored
  availability and retained the cancelled booking. The booking remained
  visible after the event was archived.
- Customer and administrator pages were checked at a 375px viewport. Both had
  no horizontal document overflow in the local browser.

## Review notes

- Booking and cancellation use transactions and conditional database updates
  to keep seat counts and booking state consistent under concurrent requests.
- Passwords use `scrypt`; comparison uses a timing-safe check. JWT signing uses
  an environment-provided secret, issuer/audience checks, and a 15-minute
  expiration.
- PostgreSQL enforces unique event codes, monetary precision, foreign-key
  restrictions, and other schema constraints. Event deletion is a soft delete,
  preserving historical bookings.
- A source search found no use of unsafe HTML insertion, dynamic evaluation,
  raw SQL, or browser storage for tokens. The access token is held in React
  memory; as documented in the README, refreshing the page ends the session.

## Remaining attention

- Add login rate limiting before exposing the API publicly to reduce
  credential-stuffing and brute-force risk.
- Admin creation is intentionally not exposed through public registration, but
  the repository does not include an administrator seed command. Evaluation or
  deployment therefore needs a separately controlled provisioning step with
  no default credentials.
- Confirm that memory-only sessions and sign-out on page refresh are acceptable
  for the intended product experience.
- This was a local code, automated-test, and browser review, not a penetration
  test or a verification of a deployed production environment.
