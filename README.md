# Bannerly

LinkedIn banner generator for UIUC students. Pick a template, it fills in with your name, major and college, tweak the colors and layout, check it behind a mock profile card, and download the PNG.

CS 409 final project, Fall 2026.

## Stack

- `apps/web` – React + Vite + Tailwind
- `apps/api` – Express + Prisma (Postgres), Passport auth, Playwright for PNG export
- `packages/banner` – template definitions and the banner component shared by both

## Running locally

You need Node 20+ and a local Postgres.

```sh
npm install
npx playwright install chromium

createdb bannerly
cp apps/api/.env.example apps/api/.env   # set DATABASE_URL and JWT_SECRET
npm run db:migrate
npm run db:seed

npm run dev
```

Web app: http://localhost:5173, API: http://localhost:4000.

Seeded demo accounts (dev only):

- `maya@illinois.edu` / `illinois2027` – student
- `admin@illinois.edu` / `admin-illinois` – admin (moderation page)

Sign-ups need an `@illinois.edu` email. Google sign-in works once `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set in `apps/api/.env` (redirect URI: `http://localhost:4000/api/auth/google/callback`).

## Other commands

```sh
npm run typecheck                              # all workspaces
npm run db:migrate -w apps/api -- --name xyz   # after changing prisma/schema.prisma
npm run db:studio -w apps/api                  # browse the database
```

## Deploying

- Postgres: Supabase or Neon, connection string in `DATABASE_URL`.
- API: Render web service built from `apps/api/Dockerfile`. Set `DATABASE_URL`, `JWT_SECRET`, `WEB_URL`, `API_URL`, `NODE_ENV=production`.
- Web: Vercel with root directory `apps/web` and `VITE_API_URL` pointing at the API.
