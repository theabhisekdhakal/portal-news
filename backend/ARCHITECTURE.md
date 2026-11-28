# Architecture — News Portal Backend

> Companion to `claude.md` (the project brief / source of truth for product scope and build
> order). This file documents the architecture actually implemented in this repo: a
> **modular monolith**, and how it maps to the codebase on disk.

---

## 1. Architectural style: modular monolith

**One Django project, one deployable unit, strict app boundaries.** Not microservices.

- All 8 apps run in a single process, share one database, and are deployed together.
- Each app owns its own models, and will own its own serializers/views/urls as the API is
  built out — no app reaches into another app's internals directly; cross-app relationships
  go through Django's ORM (`ForeignKey` / `ManyToManyField`) only.
- A domain gets pulled out into its own service later **only if** it proves it needs
  independent scaling, a different release cadence, or a different language/runtime.
  Nothing in this codebase should be built to anticipate that split prematurely.

Why this over microservices: the team is small, the domains (news, locations, media,
calendar, ads) are tightly related and share the same read models (a news feed joins
location + author + category in one query), and operational complexity of a distributed
system isn't justified at this stage. A modular monolith gets the same code-organization
discipline (clean boundaries, one app = one responsibility) without network calls between
every domain.

---

## 2. Project layout

```
backend/
├── manage.py
├── core/                  # Django project package: settings, root urls, wsgi/asgi
│   ├── settings.py
│   ├── urls.py
│   ├── wsgi.py
│   └── asgi.py
├── common/                # Shared base classes used by every app (no views/API of its own)
│   └── models.py          #   -> TimeStampedModel (created_at / updated_at)
├── locations/              # Province → District → Municipality → Ward
├── accounts/                # User, Role, ReporterProfile, auth
├── news/                    # Category, Tag, News, Comment
├── media_content/            # Podcast / radio / TV / video
├── calendar_app/               # BS calendar + rashifal
├── ads/                          # Ad slots + click/impression tracking
└── notifications/                  # In-app / push notifications
```

**Naming note:** `claude.md` §5 calls the shared base-class module `core`. Since the
project settings package itself is now named `core` (per explicit instruction, replacing
the default `config`), the shared base-class app was named **`common`** instead to avoid a
name collision between "the Django project package" and "the app with `TimeStampedModel`".
Functionally it is the same thing `claude.md` describes — every model across every app
inherits `common.models.TimeStampedModel` for `created_at`/`updated_at`.

---

## 3. App dependency graph

Dependencies only flow one direction — lower apps never import from higher ones:

```
common  (TimeStampedModel — depended on by everything)
   │
locations  (Province → District → Municipality → Ward)
   │
   ├── accounts   (User.ward → locations.Ward)
   │      │
   │      ├── news       (News.author → accounts.User, News.ward → locations.Ward)
   │      ├── notifications (Notification.user → accounts.User)
   │      └── (ads has no dependency on accounts)
   │
   └── ads         (Advertisement.ward → locations.Ward)

media_content, calendar_app  — standalone, no cross-app FKs
```

This graph is why `locations` must migrate before `accounts`, and `accounts` before
`news`/`notifications` — Django's migration autodetector resolves this automatically from
the FK declarations, but it's worth knowing when reasoning about seed order (seed
`locations` → `accounts` (roles + a superadmin) → everything else).

---

## 4. Request path (target production shape)

Only `manage.py runserver` exists today (local dev). The target shape from `claude.md` §4:

```
   Web (Next.js SSR/ISR)          Mobile (React Native)
            │                              │
            └──────────────┬───────────────┘
                            │
                   CDN (Cloudflare) — cache, WAF, DDoS, TLS
                            │
                   Nginx — reverse proxy, rate limiting, static files
                            │
             ┌──────────────┴──────────────┐
       Next.js server                Django API (Gunicorn/Uvicorn)
       (SSR/ISR, its own cache)      DRF + JWT + RBAC   ← this repo
                                            │
                    ┌───────────────────────┼──────────────┐
              PostgreSQL                 Redis          Celery workers
              (primary +            (cache, sessions,   (notifications,
               read replica)         celery broker)      media encode,
                                                           scheduled jobs)
                                                               │
                                                     Object storage (S3/MinIO)
```

Both clients call the **same** `/api/v1/...` JSON endpoints. Next.js's server calls them
for SEO/caching reasons (SSR/ISR); the mobile app calls them directly. Django never renders
HTML or knows which client it's talking to — see §5.

---

## 5. Core principles this codebase follows

1. **Headless / API-first.** Django will only ever emit JSON. No server-rendered templates,
   no presentation logic (no "2 hours ago" formatting, no localized display strings) —
   that belongs to the client. See `claude.md` §3.5.
2. **One API, two clients.** No client-specific endpoints or response shapes. If mobile
   needs less data than web on a list view, that's solved with query params
   (`?fields=...`) or a summary vs. detail serializer — not a second endpoint.
3. **Caching absorbs load, not the backend.** Django/Postgres should rarely be hit for a
   popular, already-published article — Redis and the CDN edge serve those. Backend load
   is expected mainly on writes (publish/edit) and cache misses. See `claude.md` §9.
4. **RBAC enforced server-side, always.** Three roles — Superadmin, Reporter, Reader.
   Every write endpoint checks role + ownership in DRF permission classes; the client's
   UI hiding a button is not a security boundary.
5. **Bilingual by convention.** Any user-facing text field pairs `field` (English) with
   `field_np` (Nepali/Devanagari). The API returns both; the client decides what to show.

---

## 6. Data layer

- **Base model:** every model inherits `common.models.TimeStampedModel` — guarantees
  `created_at`/`updated_at` everywhere without repeating the fields per app.
- **Indexes:** declared explicitly per model (`Meta.indexes`), matching the access
  patterns called out in `claude.md` §6 — e.g. `News` is indexed on `status`,
  `published_at`, and the composite `(scope_level, published_at)` / `(ward, published_at)`
  pairs that back the location-ranked feed query (§8 of `claude.md`).
- **Deletion strategy:** FKs that represent optional/soft relationships (`Ward` on `News`
  and `Advertisement`, `Category.parent`, `Role`/`Ward` on `User`) use `on_delete=SET_NULL`
  with `null=True` — deleting a ward or category doesn't cascade-delete unrelated content.
  Required relationships (`News.author`, `News.category`, `Comment.news`/`user`) use
  `CASCADE`, matching their non-nullable spec in `claude.md`.
- **Auth:** custom `accounts.User` (extends `AbstractUser`) with `USERNAME_FIELD = 'email'`
  — login is by email as specified, while `username` is kept as a required secondary field
  for Django admin/internal tooling compatibility.

---

## 7. What's implemented vs. what's next

| Layer | Status |
|---|---|
| Project scaffold (`core` settings package, 8 apps) | ✅ Done |
| Models for all 7 domain apps + `common.TimeStampedModel` | ✅ Done, matches `claude.md` §6 |
| Django admin registration | ✅ Done (basic — for data entry, not the final dashboard) |
| Migrations | ✅ Done, applied to local SQLite |
| Settings split (base/dev/prod), Docker + docker-compose, Postgres, Redis | ⬜ Not started |
| DRF, JWT auth, drf-spectacular, RBAC permission classes | ⬜ Not started |
| Serializers (list/detail), views, `/api/v1/` URLs | ⬜ Not started |
| Location-ranked feed query + Redis caching | ⬜ Not started |
| Celery (notifications, media transcode, scheduled jobs) | ⬜ Not started |
| Seed data (Nepal provinces/districts/municipalities/wards) | ⬜ Not started |

Follow `claude.md` §11 for build order from here — `locations` seed data and its read-only
API is next, then `accounts` (JWT auth + RBAC), then `news`.
