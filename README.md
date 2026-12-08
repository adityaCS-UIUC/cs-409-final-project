# Bannerly

LinkedIn banner generator for UIUC students. Pick a template, it fills in with your name, major and college, tweak the colors and layout, check it behind a mock profile card, and download the PNG.

CS 409 final project, Fall 2026.

## Stack

- `apps/web` – React + Vite + Tailwind
- `apps/api` – Express + Prisma (Postgres), Passport auth, Playwright for PNG export
- `packages/banner` – template definitions and the banner component shared by both

## Running locally

You need Node 20+ and a local Postgres. Node 22 or 24 is recommended for the locked Prisma version.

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
npm run typecheck                            # all workspaces
npm test                                     # shared design and QR regressions
npm run test:integration                     # database + API + real PNG rendering
npm run build                                # production build
npm run db:deploy -w apps/api                 # apply committed migrations
npm run db:migrate -w apps/api -- --name xyz   # after changing prisma/schema.prisma
npm run db:studio -w apps/api                  # browse the database
```

## Deploying

- Postgres: Supabase or Neon, connection string in `DATABASE_URL`.
- API: Render web service built from `apps/api/Dockerfile`. Set `DATABASE_URL`, `JWT_SECRET`, `WEB_URL`, `API_URL`, `NODE_ENV=production`.
- Web: Vercel with root directory `apps/web` and `VITE_API_URL` pointing at the API.

## Community templates and QR links

- Submit a template with built-in art or a PNG, JPEG, or WebP background. Uploads are center-cropped in the browser to 1584 × 396 and stored as PNGs in Postgres. Source files may be up to 10 MB; the normalized PNG must be below 2 MB. Background assets have public URLs, including while their template is pending review.
- Template authors can name headline/subline slots and supply default text, such as an organization name. Blank defaults use each student's profile. Palette, font, and position choices remain curated.
- Administrators approve, reject, or feature submissions. Pending and rejected templates cannot be opened from the gallery.
- In the editor, open **Logo and QR**, enter an http/https profile or portfolio URL, then enable the QR code. Links are limited to 106 UTF-8 bytes. The QR encoder runs in the shared package and is used in both the live preview and server PNG export.
- Trending uses creation/remix events from the last seven days. Lifetime counts remain on ordinary gallery cards; seeded historical counts do not count as recent activity.
- Library share links support view/remix access and **Turn off sharing**. Remix replaces the college wordmark and clears the original owner's QR destination.

Run the migration before starting an existing checkout:

```sh
npm run db:generate -w apps/api
npm run db:deploy -w apps/api
```

## Tagline suggestions and additional export sizes

- In the editor's Text section, students with a major on file see a few tagline ideas under the subline field, matched by keyword against their major (falling back to generic ones for an unmatched or missing major). Picking one replaces the subline; the factual "Major · Class of Year" default is always still available by typing over it.
- Export supports five platform sizes: the LinkedIn banner (1x/2x), an email-signature crop at the same 4:1 shape, and three non-4:1 targets — X header, GitHub social preview, and a Zoom virtual background. The three wider/taller targets center the unmodified banner on their real platform pixel size and pad it with the banner's own palette color, rather than stretching or cropping the design. `EXPORT_SIZES` and `fitBannerRect` in `packages/banner/src/sizes.ts` define the sizes and the letterboxing math; `/render?size=...` and `GET /api/banners/:id/render.png?size=...` both accept a size key, defaulting to `linkedin` for any unrecognized value.

## Branding configuration

Edit `packages/banner/src/brand.json` to configure the app/school names, email domain, wordmark text, location, six curated palettes, colleges, and UI accent colors. The frontend, profile validation, and banner renderer share this file. Rebuild both apps after changing it. `ALLOWED_EMAIL_DOMAIN` overrides the configured email domain on the API. Existing profiles and saved designs retain their stored values; changing the configuration is not a database migration.

## Validation

`npm test` requires no database. `npm run test:integration` uses `apps/api/.env`, creates isolated users/templates/assets, and removes its fixtures afterward. Run it against a development database with `npm run dev` already running: the actual PNG renderer loads the web app's `/render` page, including its API asset proxy. Chromium must be installed. Do not point integration tests at a production database.

The integration check covers background ownership and validation, moderation roles, pending-template visibility, text defaults, owner access, QR URL validation, save deduplication, weekly usage, view/remix permissions, QR removal on remix, 1x/2x PNG dimensions, letterboxed export sizes, an invalid size falling back to the LinkedIn banner, share revocation, and version restore. The QR regression matrix and an exported banner were independently decoded with macOS Core Image. A separate test confirms version history pruning: old versions beyond the cap are deleted, but version numbers keep climbing and are never reused.

Version history is capped at the most recent 30 versions per banner (`MAX_VERSIONS` in `apps/api/src/lib/banners.ts`); every distinct save still gets its own version, so restoring to a recent one always works, but an active editing session can't grow a banner's history without bound. Version numbers are stable identifiers, not row counts — the frontend derives "current version" from the highest `n`, not from how many version rows are left.

## Proposal scope still open

- Google OAuth needs deployment-specific Google client credentials; the email/password flow works locally.
- Organization template-set pages (a single link for an RSO's whole template collection) remain the proposal's one unbuilt stretch goal.
- Uploaded backgrounds use database storage for this project. Larger deployments may want object storage and asset cleanup. College logos are configurable text wordmarks.
- Banner fonts currently load from Google Fonts. Bundle the font files if fully offline rendering is required.
