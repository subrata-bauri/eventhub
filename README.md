# EventHub

EventHub is a full-stack event ticket booking system. The repository is organized
with separate `backend/` and `frontend/` directories; backend development is the
current focus.

## Stack

- Backend: Node.js, Express, TypeScript, Prisma
- Frontend: React, HTML5, CSS3, Tailwind CSS
- Database: PostgreSQL
- Testing: Vitest, Supertest, and React Testing Library

The backend currently provides a minimal Express health check so the server and
test setup can be verified. Database schema and application features will be
added separately.

## Backend development

Use Node.js 22.12 or newer.

```powershell
cd backend
npm install
Copy-Item .env.example .env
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

## TDD approach

Work on one feature at a time: write a focused test and run it to confirm it
fails for the expected reason, implement the smallest change that makes it pass,
then refactor where useful. Run the relevant tests and type checks before
committing each small, descriptive change.

## Project directories

- `backend/`: Express API, Prisma dependency, and backend tests
- `frontend/`: reserved for the React application
- `reports/`: test reports
- `screenshots/`: application screenshots
- `prompts/`: AI conversation history

## My AI Usage

AI assistance was used to initialize the project structure, configure the
backend tooling, and create and verify the initial health-check test scaffold.
