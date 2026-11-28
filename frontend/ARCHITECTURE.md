# Architecture — News Portal Frontend

> Companion to `CLAUDE.md` (product brief) and `../backend/ARCHITECTURE.md` (the API this
> app consumes). This file documents the frontend as actually implemented: a **Next.js App
> Router app acting as a BFF (backend-for-frontend)** in front of the headless Django API.

---

## 1. Architectural style: Next.js as a thin BFF, Django owns all state

The Django API is **headless and presentation-free** (backend `claude.md` §3.5) — it returns
raw JSON, ISO timestamps, and bilingual field pairs. This app's job is entirely presentation
and orchestration:

- Fetch from `/api/v1/...`, format for humans (relative time, language choice), and render.
- Hold the reader's session (JWT) and location preference (ward) as **httpOnly cookies**,
  not localStorage — so Server Components can read them on every request without a client
  round-trip, and tokens are inaccessible to injected/XSS'd JS.
- No independent database, no duplicated business logic (RBAC, the location-ranked feed
  ordering, comment moderation state) — all of that is enforced server-side by Django and
  simply reflected here.

---

## 2. Project layout

```
frontend/
├── src/
│   ├── app/                    # Routes only (App Router) — thin, no business logic
│   │   ├── layout.tsx            # Root layout: Header + Footer shell
│   │   ├── page.tsx               # Home — location-ranked feed
│   │   ├── news/[slug]/page.tsx    # Article detail + comments
│   │   ├── category/[slug]/page.tsx
│   │   ├── media/page.tsx          # Podcast/radio/TV/video list
│   │   ├── media/[id]/page.tsx
│   │   ├── calendar/page.tsx        # Rashifal (BS calendar day lookup: same API, add a page as needed)
│   │   ├── login/page.tsx
│   │   ├── register/page.tsx
│   │   └── me/page.tsx              # Profile (protected)
│   ├── components/              # Presentational React components, grouped by domain
│   │   ├── layout/                # Header, Footer — app chrome
│   │   ├── news/                  # NewsCard, ScopeBadge, CommentForm
│   │   ├── media/                 # MediaCard
│   │   ├── accounts/               # LoginForm, RegisterForm, LogoutButton
│   │   └── ui/                      # Generic, domain-agnostic (Pagination, EmptyState)
│   ├── features/                 # One folder per backend app — the integration layer
│   │   ├── locations/               # types.ts (Province/District/Municipality/Ward) + api.ts
│   │   ├── accounts/                  # + actions.ts (login/register/logout Server Actions)
│   │   ├── news/                        # + actions.ts (postComment Server Action)
│   │   ├── media/
│   │   ├── calendar/
│   │   ├── ads/
│   │   └── notifications/
│   ├── lib/                       # Cross-cutting infrastructure, not domain-specific
│   │   ├── api-client.ts            # apiFetch<T>() — envelope unwrapping, ApiError
│   │   ├── config.ts                  # Env var access, cookie names
│   │   ├── session.ts                   # Reads the BFF session cookies (server-only)
│   │   ├── safe.ts                        # safely() — degrade a page if Django is down
│   │   └── format.ts                        # Relative time, duration, bilingual field pick
│   └── types/
│       └── api.ts                 # ApiEnvelope<T>, Paginated<T> — shared response shapes
├── next.config.ts                # next/image remotePatterns for Django MEDIA_URL
└── .env.example
```

**Why `features/` mirrors the backend's 7 apps exactly** (`locations`, `accounts`, `news`,
`media_content` → `media`, `calendar_app` → `calendar`, `ads`, `notifications`): when the API
contract for a domain changes, there is exactly one folder to update on this side. A
`types.ts` in each feature is a hand-kept mirror of that Django app's serializers — comments
in each file point back to the source (`backend/<app>/serializers.py`) so drift is easy to
spot during review.

**Why `app/` stays thin:** route files only compose `features/*` calls with
`components/*` — no `fetch` calls or business rules live in `app/`. This keeps routes easy to
scan and means feature logic is testable without rendering a page.

---

## 3. The BFF decision: why the browser never calls Django directly

Django has **no CORS configured** (see `backend/core/settings.py` — `django-cors-headers` is
not installed) and the backend brief's own security checklist calls for cookie-based sessions
on web as an alternative to bearer tokens in client JS. Rather than adding CORS + storing
JWTs in `localStorage` (readable by any injected script), this app draws the boundary at the
Next.js server:

```
Browser  ──same-origin──>  Next.js server  ──server-to-server, no CORS──>  Django API
  (httpOnly session            (Server Components,
   cookie only, no                Route Handlers,
   token in client JS)             Server Actions)
```

- **Reads** (feed, article, categories, media, rashifal): Server Components call
  `features/*/api.ts` directly, using Next.js's extended `fetch` for caching (see §4).
- **Writes** (login, register, logout, post a comment): Next.js **Server Actions**
  (`features/*/actions.ts`, `'use server'`) run on the server, call Django with the token
  read from the httpOnly cookie, and mutate cookies/redirect as needed. No client-side
  `fetch` to Django ever happens, and no API route handlers were needed for this — Server
  Actions cover both the "browser posts a form" and "own session cookie" cases directly.
- The **access token itself is never sent to the browser** — only an httpOnly cookie that
  the browser cannot read via JS. This is strictly more secure than the mobile app's
  approach (secure on-device storage), which is fine: mobile talks to Django directly per
  the backend brief's "one API, two clients" principle (`backend/claude.md` §3.3) — it isn't
  in a browser sandbox, so the localStorage/XSS risk this sidesteps doesn't apply there.

Trade-off accepted: every Django-backed page requires SSR (or a Server Action), so pure
client-side SPA navigation to fresh data isn't the default. That's intentional — it's also
what SEO/ISR wants (`backend/claude.md` §9).

---

## 4. Caching strategy (mirrors backend `claude.md` §9)

Next.js's `fetch` cache (`next: { revalidate }`) is set per-endpoint in each feature's
`api.ts`, matching the backend's own TTL table:

| Feature call | Revalidate | Matches backend guidance |
|---|---|---|
| `news.getNewsFeed` | 60s | "Homepage / breaking: 30s–5m" |
| `news.getNewsBySlug` | 300s | "Recent article: 10–30m" (conservative default; tune once posts have real edit cadence) |
| `news.getCategories` | 3600s | Category tree changes rarely |
| `locations.*` | 86400s | Province/District/Municipality/Ward hierarchy is near-static |
| `media.*` | 300s | Media list/detail |
| `calendar.*` | 3600s | "Rashifal / calendar: until next day" (conservative default) |
| `ads.getAds` | 300s | Ad slot contents |
| `accounts.*`, `notifications.*`, comments | `no-store` | Per-user / must be fresh |

Redis (backend `claude.md` §9) caches the *Django-side* query results; Next.js's fetch cache
sits in front of that as a second layer, so a cache hit here means Django isn't touched at
all for that request.

---

## 5. Auth session shape

One token pair per **session scope** — `en`, `np` (the two editions) and `admin` (the
edition-less superadmin) — so logging into one never authenticates the others. Set/cleared by
`features/accounts/actions.ts`, renewed by `src/proxy.ts`:

| Cookie | httpOnly | Purpose |
|---|---|---|
| `np_access_<scope>` | yes | JWT access token, 30 min (matches `SIMPLE_JWT.ACCESS_TOKEN_LIFETIME`) |
| `np_refresh_<scope>` | yes | JWT refresh token, 7 days (matches `SIMPLE_JWT.REFRESH_TOKEN_LIFETIME`) |
| `np_ward` | no | Reader's ward id — drives the location-ranked feed without a login |

`np_ward` is deliberately **not** httpOnly: it holds no secret. The token cookies are httpOnly
and never touched by client JS.

**Silent refresh** (`src/proxy.ts`) runs before every request. When a scope's access token is
missing or about to expire it calls `auth/refresh/` and writes the new pair both to the
response (for the browser) and onto the request's own Cookie header (so the page rendering
right now already sees it). Django **rotates** refresh tokens — each works once — so
concurrent requests carrying the same refresh token share one rotation, remembered for 30s.
That memory is per Node process: running several instances behind a load balancer needs
either sticky sessions or a shared store for it. A refresh token Django rejects clears that
scope's cookies; Django being unreachable leaves the session untouched.

The newsroom pages under `/[edition]/dashboard/*` accept the edition's own reporter session
or, failing that, the superadmin's (`lib/session.ts#getStaffSession`) — that is how a
superadmin, who has no edition session, edits either edition's articles.

---

## 6. Core principles carried over from the backend

1. **No presentation logic crosses the API boundary in reverse either.** `lib/format.ts` is
   the *only* place relative-time formatting, duration formatting, and bilingual field
   selection happen — never inline in a component and never assumed by a `features/*/api.ts`
   call.
2. **RBAC is not re-implemented here.** This app never decides who *can* do something beyond
   hiding a button for UX; Django's permission classes are the actual boundary
   (`backend/claude.md` §7). A hidden "Edit" button here is convenience, not security.
3. **Bilingual fields are passed through, not resolved.** Every type in `features/*/types.ts`
   keeps both `field` and `field_np`; `pickBilingual()` in `lib/format.ts` is the single
   switch point for a future language toggle — not yet wired to a UI control.
4. **One API, two clients** means this app must never assume a web-only response shape. If a
   `features/*/api.ts` call needs a smaller payload for a component, that's a serializer
   discussion with the backend (`?fields=`), not a frontend-only workaround.

---

## 7. What's implemented vs. what's next

| Layer | Status |
|---|---|
| Project scaffold (Next.js 16, App Router, TypeScript, Tailwind v4) | ✅ Done |
| `lib/` — typed API client, envelope unwrapping, session cookies, formatting | ✅ Done |
| `features/*` — types + read/write calls for all 7 backend apps | ✅ Done |
| Home feed (location-ranked), category feed, article detail + comments | ✅ Done |
| Media list/detail, daily rashifal | ✅ Done |
| Auth: register, login, logout (Server Actions, httpOnly cookies), profile page | ✅ Done |
| Ward picker UI (set/change location preference) | ✅ Done |
| Silent JWT refresh with token rotation (`src/proxy.ts`, see §5) | ✅ Done |
| Ad slot rendering (`<AdSlot>`) + superadmin ad management | ✅ Done |
| BS calendar month grid + day page | ✅ Done |
| Reporter / district-reporter / superadmin dashboards, on live endpoints | ✅ Done |
| Two single-language editions (`/en`, `/np`) in place of a language toggle | ✅ Done |
| Live API integration — no mock data layer (see `API.md`) | ✅ Done |
| Notifications UI (backend endpoints exist; no `features/notifications` or bell/inbox yet) | ⬜ Not started |
| Automated frontend tests | ⬜ Not started |

Next up: notifications. It is additive to the existing `features/*` modules and needs no
change to the BFF/cookie architecture in §3.
