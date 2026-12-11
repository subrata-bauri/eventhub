# EventHub Application Audit

**Date:** 2026-12-11

**Result:** Automated checks and local full-stack smoke testing passed. No
application behavior defect was reproduced, so no regression test or application
code fix was needed.

## Verification results

| Area | Command or exercise | Result |
| --- | --- | --- |
| Backend tests and coverage | `npm run test:coverage` | 12 test files, 83 tests passed |
| Backend statements | V8 coverage | 84.57% |
| Backend branches | V8 coverage | 76.20% |
| Backend functions | V8 coverage | 95.00% |
| Backend lines | V8 coverage | 84.53% |
| Backend typecheck and build | `npm run typecheck`, `npm run build` | Passed |
| Database setup | `npm run db:validate`, `npm run db:generate`, `npm run db:migrate:test` | Passed |
| Frontend tests and coverage | `npm run test:coverage` | 4 test files, 27 tests passed |
| Frontend statements | V8 coverage | 87.28% |
| Frontend branches | V8 coverage | 82.92% |
| Frontend functions | V8 coverage | 87.76% |
| Frontend lines | V8 coverage | 87.55% |
| Frontend lint, typecheck, and build | `npm run lint`, `npm run typecheck`, `npm run build` | Passed |

Coverage includes backend `src/**/*.ts` other than generated Prisma code, and
frontend application TS/TSX excluding test and setup files. No coverage
threshold was configured.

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
