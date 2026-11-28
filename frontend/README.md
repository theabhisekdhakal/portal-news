# News Portal — Frontend

Web client for the location-aware Nepal news portal. Next.js (App Router) consuming the
Django API in `../backend`. See **`CLAUDE.md`** for the product brief and **`ARCHITECTURE.md`**
for how this app is structured and why.

## Prerequisites

- Node.js 20+
- The backend running locally (see `../backend/README.md` / `../backend/claude.md`) —
  this app has no data of its own.

## Setup

Start the backend first — there is no mock data, every page reads from it:

```bash
cd ../backend
python manage.py migrate
python manage.py seed_locations   # provinces / districts / municipalities / wards
python manage.py seed_editions    # a superadmin + reporters, categories, sample articles
python manage.py runserver        # http://127.0.0.1:8000
```

Then this app:

```bash
npm install
cp .env.example .env.local   # then edit API_BASE_URL if your backend isn't on :8000
npm run dev
```

Open http://localhost:3000. With the backend down, public pages render an empty state rather
than crashing (see `src/lib/safe.ts`), and anything behind a login fails.

`seed_editions` prints the dev-only password its accounts share. Sign in as a reporter at
`/en/login` or `/np/login` (`en.reporter@…`, `en.editor@…`, `ne.reporter@…`, `ne.editor@…` —
the editors are district reporters, who review the others' submissions) and as the
superadmin at `/admin/login`.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start the dev server at :3000 |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, no emit |

## Where things live

- `src/app/` — routes (pages), thin — no data-fetching logic of their own
- `src/features/<domain>/` — one folder per backend Django app (`news`, `locations`,
  `accounts`, `media`, `calendar`, `ads`, `notifications`): types + API calls (+ Server
  Actions for writes)
- `src/components/` — presentational UI, grouped by domain, plus a generic `ui/`
- `src/lib/` — the typed API client, env config, session/cookie helpers, formatting

Full annotated tree and the reasoning behind it: **`ARCHITECTURE.md`**.

## Environment variables

See `.env.example`. `API_BASE_URL` is server-only (never sent to the browser) — the browser
never talks to Django directly; see `ARCHITECTURE.md` §3 for why.
