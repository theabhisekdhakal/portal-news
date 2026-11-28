# Location-Based News Portal — Project Brief

> This file is the single source of truth for the project. Feed it to Claude Code
> (place it at the repo root as `CLAUDE.md`). It defines what we are building,
> the architecture, the data models, the API contract, and the build order.

---

## 1. What we are building

A location-aware news portal for Nepal, delivered as **both a web app and a mobile app**,
sharing **one backend API**. Reference model: Hamro Patro / Nepali Patro (an all-in-one
platform: news + calendar + rashifal + media + utilities, free and ad-supported).

**The defining feature:** when a user opens the platform, they see news for their own
locality first, then progressively wider news:

```
Ward news → District news → Provincial news → National news → International news
```

Example: a user in **Bagmati Province → Kathmandu District → Kathmandu Metro → Ward 01**
sees Ward 01 news at the top, then Kathmandu district, then Bagmati, then national, then world.

Beyond news, the platform includes: podcasts, radio, TV, a Bikram Sambat (BS) calendar,
rashifal (daily horoscope), reporter profiles attached to each article, and ad slots.

---

## 2. Tech stack

| Layer | Technology |
|---|---|
| Backend | Django + Django REST Framework (DRF) — **JSON API only, headless** |
| Web frontend | Next.js (SSR + ISR for SEO and edge caching) |
| Mobile | React Native (or Flutter) — consumes the same API |
| Database | PostgreSQL (+ read replica later) |
| Cache / Queue broker | Redis |
| Background jobs | Celery |
| Media storage | S3 / MinIO + CDN |
| Reverse proxy | Nginx |
| CDN / Security | Cloudflare |
| API docs | drf-spectacular (OpenAPI / Swagger) |
| Auth | JWT (access + refresh), e.g. djangorestframework-simplejwt |
| Deployment | Docker + docker-compose |

---

## 3. Architecture decisions (do not deviate without discussion)

1. **Modular monolith, NOT microservices.** One Django project, clean app boundaries.
   Extract a service later only if one domain proves it needs independent scaling.
2. **Headless / API-first.** Django outputs only JSON. It knows nothing about presentation.
   Both web and mobile are "just clients."
3. **One API serves web + mobile.** Same endpoints, same JSON. The only difference:
   - Web: `Browser → Next.js server (SSR/ISR, cached) → API → Django`
   - Mobile: `App → API → Django` (direct JSON call)
4. **Caching-first scaling.** Load is absorbed by the CDN/edge and Redis, not the backend.
   Target: 1000+ concurrent readers with near-zero backend load.
5. **Return raw data, never presentation.** ISO timestamps (not "2 hours ago"),
   base image URLs (client picks size), bilingual fields (client picks language).

---

## 4. High-level architecture

```
        Web (Next.js SSR/ISR)        Mobile (React Native)
                 │                            │
                 └───────────┬────────────────┘
                             │
                    CDN (Cloudflare)  ── cache · WAF · DDoS · SSL
                             │
                    Nginx  ── reverse proxy · rate limit · static
                             │
              ┌──────────────┴──────────────┐
        Next.js server                Django API (Gunicorn/Uvicorn)
                                       DRF · JWT · RBAC
                                             │
                        ┌────────────────────┼───────────┐
                   PostgreSQL              Redis        Celery workers
                   (primary +           (cache ·        (notifications,
                    read replica)        sessions ·      media encode,
                                         celery broker)  scheduled jobs)
                                                             │
                                                    Object storage (S3/MinIO)
                                                    images · audio · video
```

---

## 5. Django apps (modular monolith structure)

One project, seven apps. Each app owns its models, serializers, views, and URLs.

| App | Responsibility |
|---|---|
| `accounts` | Users, roles, authentication, reporter profiles |
| `locations` | Province / District / Municipality / Ward hierarchy |
| `news` | Articles, categories, tags, location scoping, comments |
| `media_content` | Podcast, radio, TV, video |
| `calendar_app` | BS calendar days, tithi, events, rashifal |
| `ads` | Ad slots, placement, targeting, impression/click tracking |
| `notifications` | Push + email notifications |

Keep a shared `core` app/module for base classes (e.g. `TimeStampedModel`).

---

## 6. Data models (complete spec)

All models should inherit a `TimeStampedModel` base (`created_at`, `updated_at`).
Bilingual text fields end in `_np` for Nepali (Devanagari) alongside the English field.
Use `slug` fields for SEO-friendly URLs. Add DB indexes where noted.

### 6.1 `locations` app

**Province**
- `id` (PK)
- `name` (CharField)
- `name_np` (CharField)
- `code` (CharField, unique)

**District**
- `id` (PK)
- `province` (FK → Province, on_delete=CASCADE, related_name="districts")
- `name`, `name_np`
- `code` (unique)

**Municipality**
- `id` (PK)
- `district` (FK → District, related_name="municipalities")
- `name`, `name_np`
- `type` (choices: metropolitan / sub_metropolitan / municipality / rural_municipality)
- `total_wards` (PositiveIntegerField)

**Ward**
- `id` (PK)
- `municipality` (FK → Municipality, related_name="wards")
- `ward_number` (PositiveIntegerField)
- unique_together: (municipality, ward_number)
- INDEX on this pair.

### 6.2 `accounts` app

**Role**
- `id` (PK)
- `name` (choices: superadmin / reporter / reader; unique)

**User** (custom user model — set `AUTH_USER_MODEL`)
- extend `AbstractBaseUser` + `PermissionsMixin` (or `AbstractUser`)
- `role` (FK → Role)
- `ward` (FK → Ward, null=True, blank=True) — the user's location preference
- `full_name`, `email` (unique), `phone`
- `avatar` (ImageField/URL)
- `is_active`, `is_staff`, `date_joined`
- login by email.

**ReporterProfile**
- `id` (PK)
- `user` (OneToOne → User, related_name="reporter_profile")
- `bio` (TextField)
- `designation` (CharField)
- `photo` (ImageField/URL)
- `social_links` (JSONField)

### 6.3 `news` app

**Category**
- `id` (PK)
- `name`, `name_np`
- `slug` (unique)
- `parent` (FK → self, null=True, blank=True, related_name="children") — for subcategories

**Tag**
- `id` (PK)
- `name`, `slug` (unique)

**News** (Article)
- `id` (PK)
- `author` (FK → User, related_name="articles")
- `category` (FK → Category, related_name="articles")
- `ward` (FK → Ward, null=True, blank=True) — location the article belongs to
- `scope_level` (choices: ward / district / province / national / international) — INDEX
- `tags` (ManyToMany → Tag, blank=True)
- `title`, `title_np`
- `subheading`, `subheading_np` (CharField(300), blank) — the deck shown directly under the headline
- `slug` (unique) — INDEX
- `body` (TextField), `body_np` (TextField, optional)
- `cover_image` (ImageField/URL)
- `status` (choices: draft / published / archived; default draft) — INDEX
- `views` (PositiveIntegerField, default 0)
- `published_at` (DateTimeField, null=True) — INDEX (used heavily for ordering)
- Composite INDEX on (scope_level, published_at) and (ward, published_at).

**NewsImage** — an article's photos besides its cover (at most 20), spread between the body's paragraphs
- `news` (FK → News, related_name="images")
- `image` (ImageField, `news/images/`)
- `caption`, `caption_np` (CharField(255), blank)
- `order` (PositiveIntegerField) — ordering `['order', 'id']`
- Written through `NewsWriteSerializer`: `images` + `image_captions` add photos; `keep_images` ("3,1" — ids in their new order, `''` = none) + `keep_image_captions` keep/reorder/recaption the rest

**Comment**
- `id` (PK)
- `news` (FK → News, related_name="comments")
- `user` (FK → User, related_name="comments")
- `body` (TextField)
- `status` (choices: pending / approved / rejected; default pending)

### 6.4 `media_content` app

**MediaContent**
- `id` (PK)
- `type` (choices: podcast / radio / tv / video) — INDEX
- `title`, `title_np`
- `file_url` (URL, for downloadable/stored media)
- `stream_url` (URL, for live radio/TV)
- `duration` (DurationField or seconds int, null=True)
- `thumbnail` (ImageField/URL)
- `published_at` (DateTimeField)

### 6.5 `calendar_app` app

**CalendarDay**
- `id` (PK)
- `bs_date` (CharField, e.g. "2082-05-18") — INDEX, unique
- `ad_date` (DateField) — Gregorian equivalent
- `tithi` (CharField)
- `event` (CharField, blank=True)
- `is_holiday` (BooleanField, default False)

**Rashifal**
- `id` (PK)
- `sign` (choices: mesh / brish / mithun / karkat / simha / kanya / tula /
  brischik / dhanu / makar / kumbha / meen) — INDEX
- `period` (choices: daily / weekly / monthly; default daily)
- `date` (DateField) — INDEX
- `prediction_np` (TextField)
- `prediction_en` (TextField, blank=True)
- unique_together: (sign, period, date)

### 6.6 `ads` app

**Advertisement**
- `id` (PK)
- `ward` (FK → Ward, null=True, blank=True) — optional geo-targeting
- `slot` (choices: home_top / home_side / article_inline / article_bottom / etc.) — INDEX
- `image` (ImageField/URL)
- `link_url` (URL)
- `advertiser` (CharField)
- `is_active` (BooleanField, default True) — INDEX
- `start_date`, `end_date` (DateField)
- `impressions` (PositiveIntegerField, default 0)
- `clicks` (PositiveIntegerField, default 0)

### 6.7 `notifications` app

**Notification**
- `id` (PK)
- `user` (FK → User, related_name="notifications")
- `title`, `message` (TextField)
- `type` (choices: news / system / comment / etc.)
- `is_read` (BooleanField, default False) — INDEX
- `created_at`

---

## 7. Roles & permissions (RBAC — enforced server-side, never trust the client)

| Role | Access |
|---|---|
| **Superadmin** | Full control: users, all news, ads, media, calendar/rashifal, moderation, analytics |
| **News Reporter** | CRUD own articles, upload media, view own stats; has a public reporter profile |
| **Reader** (default) | Read, comment, bookmark, set location preference, receive notifications |

Enforce with DRF permission classes (e.g. `IsSuperadmin`, `IsReporterOrReadOnly`,
`IsOwnerOrReadOnly`). Every write endpoint checks role + ownership.

---

## 8. API design (one API for web + mobile)

Principles:
- **Versioned URLs:** everything under `/api/v1/`. Never break old mobile clients.
- **JWT auth:** `Authorization: Bearer <token>`. Access + refresh tokens.
- **List vs detail:** list endpoints return *summaries* (title, thumbnail, date) —
  never full article bodies. Detail endpoints return the full object.
- **Pagination:** `?page=2&page_size=10`.
- **Filtering:** `?ward=1&category=politics&scope_level=district`.
- **Consistent envelope** for responses and **consistent error format**.
- **Bilingual fields** returned raw; client chooses which to show.
- **ISO 8601 timestamps**; client formats relative time.

### Core endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/v1/auth/register/` | Register a reader |
| POST | `/api/v1/auth/login/` | Login → JWT (access + refresh) |
| POST | `/api/v1/auth/refresh/` | Refresh access token |
| GET  | `/api/v1/me/` | Current user's profile |
| PATCH| `/api/v1/me/` | Update profile / location preference |
| GET  | `/api/v1/locations/provinces/` | List provinces (+ nested lookups) |
| GET  | `/api/v1/locations/wards/?municipality=1` | Wards in a municipality |
| GET  | `/api/v1/news/?ward=1` | **Location-ranked feed** (summaries) |
| GET  | `/api/v1/news/{slug}/` | Full article + reporter profile |
| GET  | `/api/v1/categories/` | Category tree |
| GET  | `/api/v1/news/{slug}/comments/` | Comments for an article |
| POST | `/api/v1/news/{slug}/comments/` | Add a comment (auth) |
| GET  | `/api/v1/media/?type=podcast` | Media list by type |
| GET  | `/api/v1/media/{id}/` | Media detail |
| GET  | `/api/v1/calendar/{bs_date}/` | Calendar day details |
| GET  | `/api/v1/rashifal/?sign=mesh&period=daily` | Horoscope |
| GET  | `/api/v1/ads/?slot=home_top` | Ads for a slot |
| POST | `/api/v1/ads/{id}/click/` | Track a click |

Edition-scoped lists (`news`, `categories`, `media`, `ads`) require `?edition=en|ne`; a news
slug is only unique within its edition, so single-article calls take it too.

### Newsroom & admin endpoints (role-gated, used by the web dashboards)

| Method | Endpoint | Role | Purpose |
|---|---|---|---|
| POST/PATCH/DELETE | `/api/v1/news/`, `/api/v1/news/{slug}/` | reporter (own) / superadmin | Article CRUD. Slug auto-generated when omitted; the article takes the reporter's own edition. `cover_image` is multipart. |
| GET  | `/api/v1/news/mine/` | reporter | Caller's own articles, every status |
| GET  | `/api/v1/news/all/` | superadmin | Every article; `?edition=`, `?status=` |
| GET  | `/api/v1/news/review-queue/` | district reporter / superadmin | `pending_review` articles the caller may decide (own edition + district) |
| POST | `/api/v1/news/{slug}/review/` | district reporter / superadmin | `{decision: approved\|rejected, note}` → published / rejected |
| GET, PATCH | `/api/v1/comments/`, `/api/v1/comments/{id}/` | superadmin | Comment moderation (`status` only) |
| GET, PATCH | `/api/v1/accounts/users/`, `/api/v1/accounts/users/{id}/` | superadmin | User directory; `role`, `is_active`, `reporter_level` |
| GET  | `/api/v1/ads/all/` | superadmin | Every ad, incl. paused / out-of-window |
| POST/PATCH/DELETE | `/api/v1/ads/`, `/api/v1/ads/{id}/` | superadmin | Ad management (`image` is multipart) |
| GET  | `/api/v1/calendar/?from=&to=` | public | Calendar days in a Gregorian date range (≤ 62 days) |
| POST | `/api/v1/feedback/` | public | Reader feedback (the `feedback` app) |
| POST/PATCH/DELETE | `/api/v1/categories/`, `/api/v1/categories/{id}/?edition=` | superadmin | Category management: `name(_np)`, `slug` (blank = from name; unique per edition), `parent` (top-level, same edition), `edition`, `show_in_menu` + `menu_order` (the site's header menu). DELETE is refused while the category or its children still have articles (`News.category` cascades). |
| GET, PATCH | `/api/v1/company-details/` | public read / superadmin | The one site-wide `CompanyDetails` row: site name (`name(_np)`), `logo` / `logo_dark` (multipart), footer `tagline(_np)`, `email`, `facebook_url` / `instagram_url` / `twitter_url`, and the contact page's phone/address/location |

### Rashifal (horoscope) — `calendar_app/services.py`

`GET /api/v1/rashifal/?period=daily&date=<Nepal-local today>` always answers with all 12 signs:

- **English** (`prediction_en`) comes from a live API — freehoroscopeapi.com (no key), with
  api-ninjas.com as a daily-only fallback when `HOROSCOPE_API_NINJAS_KEY` is set.
- **Nepali** (`prediction_np`) always comes from the deterministic template generator in the
  same file, since no free Nepali horoscope API exists. The generator also supplies the
  English text whenever the live API is down. `Rashifal.source` records which one a row used.
- **No scheduler is required.** The first request of a day fills any missing rows from the
  generator and starts a background fetch of the live text (`RASHIFAL_AUTO_FETCH`, on by
  default). To pre-warm the day instead, schedule the same job:

  ```
  # 00:05 Nepal time (18:20 UTC), daily
  20 18 * * *  cd /app && python manage.py fetch_rashifal
  ```

  `fetch_rashifal` takes `--date YYYY-MM-DD` and a repeatable `--period`, and is safe to rerun.

Article status flow: `draft` → `pending_review` (ward reporter submits) → `published` or
`rejected` (district reporter, `ReporterProfile.level == 'district'`, reviews) → `archived`.

### The location-ranked feed (core algorithm)

Given a reader's `ward_id`, return articles ordered by proximity then recency:
1. Resolve the ward → its municipality → district → province.
2. Query published articles, ranked:
   - `scope_level=ward` AND `ward=reader.ward` (top)
   - then `scope_level=district` AND article's district = reader's district
   - then `scope_level=province` AND article's province = reader's province
   - then `scope_level=national`
   - then `scope_level=international`
3. Within each band, order by `published_at DESC`.
4. Paginate. Cache the result in Redis keyed by (ward_id, page).

Anonymous users: resolve ward via IP geolocation, or a one-time location prompt
stored in a cookie / localStorage; fall back to national feed.

---

## 9. Caching & performance strategy (the "no backend load" plan)

Article **content is stored permanently** (SEO + archive value). What expires is the
**cache** — and cache aggressiveness should scale with article age.

| Content | Cache TTL | Notes |
|---|---|---|
| Homepage / breaking | 30s – 5m | Changes constantly |
| Recent article (hours old) | 10 – 30m | Rarely edited after publish |
| Old article (days+ old) | Hours – days, or fully static | Frozen — safe to cache long |
| Media files | 30d+ | Immutable once uploaded |
| Rashifal / calendar | Until next day | Predictable daily change |

Techniques:
- **Next.js ISR** — old articles pre-rendered static, served from Cloudflare edge
  (zero backend hits), revalidated in background.
- **Redis** — cache location feeds, category lists, rashifal, sessions.
- **CDN** — full-page cache for anonymous readers; media via CDN.
- **Read replica** — reads to replica, writes to primary.
- **Celery** — offload notifications, media transcoding, scheduled jobs.
- **Gunicorn/Uvicorn workers** = (2 × CPU cores) + 1.
- Backend is touched mainly on publish/edit or rare cache miss.

---

## 10. Security checklist

- HTTPS everywhere (Cloudflare / Let's Encrypt).
- JWT (short-lived access + refresh); store securely on mobile (secure storage), httpOnly cookie option for web.
- Django built-ins: CSRF (for cookie flows), XSS escaping, ORM (SQL-injection safe).
- RBAC enforced server-side on every write endpoint.
- Rate limiting: Nginx + DRF throttling (per-IP and per-user).
- WAF + DDoS via Cloudflare.
- Secrets in environment variables (`.env`, never committed).
- Validate & sanitize all uploads (type, size, content) — especially reporter media.
- Automated DB backups with tested restore.
- CORS configured to allow only the web + mobile origins.

---

## 11. Build order (do it in this sequence)

1. **Project scaffold** — Django project, 7 apps, `core` base module, settings split
   (base/dev/prod), Docker + docker-compose (web, db, redis).
2. **`locations`** models + seed data (Nepal's provinces/districts/municipalities/wards)
   + read-only API.
3. **`accounts`** — custom User, Role, ReporterProfile, JWT auth, `/me/` endpoints, RBAC classes.
4. **`news`** — Category, Tag, News, Comment; the **location-ranked feed**; list vs detail
   serializers; reporter attribution.
5. **`media_content`** — model + list/detail API.
6. **`calendar_app`** — CalendarDay + Rashifal + API.
7. **`ads`** — model, slot-based serving, click/impression tracking.
8. **`notifications`** — model + API + Celery task hooks.
9. **Caching layer** — Redis config, feed caching, DRF throttling.
10. **API docs** — wire up drf-spectacular; publish `/api/schema/` + Swagger UI.
11. **Dashboards** (frontend, later) — three role-based dashboards in Next.js.

---

## 12. Conventions for Claude Code

- Every model inherits `TimeStampedModel` (`created_at`, `updated_at`).
- Add `__str__`, `Meta.ordering`, and `Meta.indexes` to every model.
- Use `related_name` on every FK/M2M (specified above).
- Serializers: separate `ListSerializer` (summary) and `DetailSerializer` (full) for News and Media.
- Keep views thin; put feed/query logic in a `selectors.py` or manager method per app.
- Write a `seeds/` management command for locations + sample data.
- Generate migrations per app; never edit generated migrations by hand.
- Bilingual: always pair `field` + `field_np`.
- Return ISO timestamps and raw URLs — no presentation logic in the API.

---

## 13. First task for Claude Code

> "Read `CLAUDE.md`. Scaffold the Django project as a modular monolith with the 7 apps
> and a `core` module. Set up settings split, Docker + docker-compose (web, postgres,
> redis), DRF, JWT auth, and drf-spectacular. Then implement the `locations` app models
> exactly as specified in section 6.1, with a seed command. Show me the structure before
> moving on to `accounts`."