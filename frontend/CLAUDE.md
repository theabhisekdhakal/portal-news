# News Portal Frontend — Project Brief

> Single source of truth for this app. Companion to `ARCHITECTURE.md` (how it's actually
> built) and `../backend/claude.md` (the API this consumes — read that first for the product
> vision, data models, and API contract).

---

## 1. What we are building

The web client for a location-aware Nepal news portal (Hamro Patro-style): news ranked
ward → district → province → national → international, plus podcasts/radio/TV/video, a BS
calendar, daily rashifal, reporter profiles, and ad slots. This is the **Next.js half** of
`../backend/claude.md`'s "one API, two clients" architecture — the other client is a future
React Native app, both talking to the same `/api/v1/` Django API.

---

## 2. Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router, SSR + ISR) |
| Language | TypeScript, strict mode |
| Styling | Tailwind CSS v4 |
| Data fetching | Native `fetch` with Next.js's extended caching (`next: { revalidate }`) |
| Auth session | httpOnly cookies set by Server Actions — no client-side token storage |
| API | Django REST Framework at `API_BASE_URL` (see `.env.example`) |

No client-side state library (Redux/Zustand/React Query) is used yet — every page is a
Server Component that fetches on the server, so there is no client cache to manage. Add one
only when a page needs client-side interactivity that outlives a single Server Action
round-trip (e.g. an optimistic like button) — don't add it preemptively.

---

## 3. Architecture decisions (do not deviate without discussion)

1. **The browser never calls Django directly.** All reads happen in Server Components, all
   writes happen through Server Actions. See `ARCHITECTURE.md` §3 for why (no CORS on the
   backend, and it keeps JWTs out of client-reachable storage).
2. **`features/<domain>/` mirrors the backend's app boundaries exactly** — `locations`,
   `accounts`, `news`, `media`, `calendar`, `ads`, `notifications`. A backend serializer
   change means editing exactly one `features/<domain>/types.ts`.
3. **`app/` holds routes only.** No `fetch`, no business rules — a page composes
   `features/*` calls with `components/*`. If a route file is doing more than that, the logic
   belongs in `features/` or `lib/` instead.
4. **Presentation formatting lives only in `lib/format.ts`.** The API returns raw ISO
   timestamps and `field`/`field_np` pairs on purpose (`backend/claude.md` §3.5) — resolving
   those into "2 hours ago" or a chosen language happens in exactly one place.
5. **RBAC is Django's job.** This app hides UI it knows the reader can't use, but every
   write still goes through Django's permission classes. Never gate a mutation on
   client-only role logic.

---

## 4. Folder structure

See `ARCHITECTURE.md` §2 for the annotated tree. Summary:

```
src/app/          routes (thin)
src/components/   presentational components, grouped by domain + a generic ui/
src/features/     one folder per backend app: types.ts, api.ts, (actions.ts where needed)
src/lib/          api-client, config, session, format, safe — cross-cutting, not domain-specific
src/types/        shared response envelope/pagination types
```

---

## 5. Conventions for Claude Code

- Every `features/<domain>/types.ts` starts with a comment pointing at the backend
  serializer file it mirrors (`// Mirrors backend/<app>/serializers.py`) — keep it accurate
  when either side changes.
- Every `features/<domain>/api.ts` function calls `apiFetch<T>()` from `lib/api-client.ts` —
  never call `fetch` directly outside that file.
- Wrap a server-rendered page's data fetch in `safely()` (`lib/safe.ts`) when the page should
  degrade gracefully (e.g. show an empty state) rather than 500 if Django is unreachable —
  use it for public read paths; let auth-required pages (e.g. `/me`) throw/redirect normally.
- Server Actions that need per-item context (e.g. `addComment` needs `slug`) take that as a
  leading argument and get `.bind(null, ...)`'d in the Server Component before being passed
  to a Client Component form — see `app/news/[slug]/page.tsx` for the pattern.
- There is no mock data layer — every `features/<domain>/api.ts` call hits the live Django
  API, so the backend (`../backend`, `python manage.py runserver`) must be running. `API.md`
  lists every endpoint this app uses.
- Edition spelling: Django's Nepali edition is `ne`, this app's (URLs, cookies, `Lang`) is
  `np`. Convert at the API boundary only, with `toApiEdition()` / `fromApiEdition()` from
  `lib/edition.ts`; serializer-mirroring types use `ApiEdition`, routes and props use `Edition`.
- `revalidatePath` matches the route *file* structure: use the pattern
  (`revalidatePath('/[edition]', 'layout')`), never a literal `/en` or `/np` — a literal
  path under a dynamic segment silently invalidates nothing.
- Bilingual: keep both `field` and `field_np` in every type; never drop the `_np` field even
  if no UI uses it yet.
- SEO goes through `lib/seo.ts`: build a page's `alternates` with `pageAlternates()` and
  its Open Graph/Twitter tags with `socialMetadata()` (a page's `openGraph` replaces the
  layout's wholesale), and mark private pages `robots: NOINDEX`. The site name is
  `siteName(lang)` from `lib/format.ts` — "Nepali Awaz" / "नेपाली आवाज", never hard-coded.
  Category descriptions live in `lib/category-seo.ts` (Django's Category has none).
- Use `next/image` with `remotePatterns` (see `next.config.ts`) for anything served from
  Django's `MEDIA_URL` — don't use a plain `<img>` for API-provided images.

---

## 6. Build order (do it in this sequence)

1. **Project scaffold** — Next.js + TypeScript + Tailwind, `lib/` infrastructure
   (`api-client`, `config`, `session`, `format`, `safe`). ✅ Done
2. **`features/*`** — types + api.ts for all 7 backend domains, matching the live
   serializers. ✅ Done
3. **Core read pages** — home feed, category feed, article detail + comments, media,
   rashifal. ✅ Done
4. **Auth** — register/login/logout as Server Actions with httpOnly cookies, profile page.
   ✅ Done
5. **Ward picker** — let an anonymous or logged-in reader set/change their location
   preference (writes `np_ward`, and `PATCH /me/` when logged in). ✅ Done
6. **Silent token refresh** — `src/proxy.ts` rotates an expiring token pair via
   `auth/refresh/` before the request that needed it fails. ✅ Done
7. **Ad slots** — a `<AdSlot slot="home_top" />` component using `features/ads`, firing
   `trackAdClick` on click. ✅ Done
8. **Notifications** — inbox/bell UI. The backend endpoints exist (`/notifications/`); there
   is no `features/notifications` module or UI yet. ⬜ Not started
9. **BS calendar page** — month grid + day page on `features/calendar`. ✅ Done
10. **Dashboards** — Reporter (own articles CRUD, submit for review), District reporter
    (review queue) and Superadmin (articles, comment moderation, users, ads, analytics),
    all on live endpoints. ✅ Done
11. **i18n** — superseded by the two single-language editions (`/en`, `/np`): the edition
    in the URL picks the language via `pickBilingual()`. ✅ Done

---

## 7. First task for a fresh Claude Code session picking this up

> "Read `CLAUDE.md`, `ARCHITECTURE.md` and `API.md`. Every page is wired to the live Django
> API (no mock data). Start the backend (`../backend`, `python manage.py runserver`) and
> `npm run dev`, then implement notifications next (§6 item 8): a `features/notifications`
> module (`types.ts` mirroring `backend/notifications/serializers.py`, `api.ts` for the list
> and `mark_read` calls) and a bell/inbox in the header. Show the plan before writing code."

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
