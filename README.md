# Portfolio

Operator portfolio with admin panel — Node.js + Express + SQLite + EJS.

## Features

- Public landing page with hero, about, projects, experience, contact form
- Admin panel (`/admin`) for editing profile, projects, experience, viewing messages
- Dark theme, responsive, zero build step
- SQLite for storage, session-based admin auth (bcrypt-hashed password)

## Quick start

```bash
npm install
npm start
# → http://localhost:4003
```

Default admin: `bosku` / `bosku123` (change via Settings tab or edit `data/portfolio.db`).

## Deploy

Any Node host works — Railway, Render, Fly.io, etc.

```bash
# Local dev
PORT=3000 npm start
```

## Stack

- **express** 5 — HTTP server
- **ejs** 6 — templates
- **better-sqlite3** — persistent storage
- **bcrypt** — password hashing
- **express-session** — admin sessions

## License

MIT
