# EventHub frontend

The frontend is a React and TypeScript single-page application built with Vite
and Tailwind CSS. Its current scope is registration, login and protected
navigation.

Start the backend on port `3000`, then run:

```powershell
npm install
npm run dev
```

The Vite development server proxies `/api` requests to the backend. Run
`npm test`, `npm run typecheck`, and `npm run build` to validate the frontend.

JWT access tokens are kept in React memory rather than browser storage, so a
page refresh ends the session.
