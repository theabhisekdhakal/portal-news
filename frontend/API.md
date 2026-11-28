# API Reference

Every API this frontend talks to, in one place. There are two completely different kinds —
keep them mentally separate:

1. **The Django backend** (`backend/claude.md`'s `/api/v1/` API) — our own product data:
   news, accounts, media, calendar, ads, notifications, locations. Called only from
   server-side code, only through `apiFetch()` in `src/lib/api-client.ts`
   (`CLAUDE.md` §5: "every `features/<domain>/api.ts` function calls `apiFetch<T>()` —
   never call `fetch` directly outside that file").
2. **Third-party APIs** (weather, reverse geocoding) — free, keyless, public services with
   no connection to Django at all. Called directly with `fetch`, wrapped in their own
   `src/lib/*.ts` helpers, and exposed to the rest of the app through two of our own Next.js
   route handlers (`/api/today`, `/api/place`).

There is no mock layer: every function below calls the live Django API. With the backend
unreachable, public pages degrade to their empty states (`safely()` in `src/lib/safe.ts`) and
anything behind a login fails — start `../backend` first (see `README.md`).

---

## 1. Django backend API

Base URL: `API_BASE_URL` (`.env`, defaults to `http://127.0.0.1:8000/api/v1`). Every response is
unwrapped from the backend's `{ success, data }` / `{ success, error }` envelope by `apiFetch`
(see `src/types/api.ts`); list endpoints return `{ count, next, previous, results }`
(`Paginated<T>`) with a default page of 10 and a maximum of 100 (`?page_size=`).

Three conventions hold across every table below:

- **Edition.** Django spells the Nepali edition `ne`; this app's URLs, cookies and `Lang` spell
  it `np`. Every `edition` sent to or read from the API goes through `toApiEdition()` /
  `fromApiEdition()` in `src/lib/edition.ts` — types that mirror a serializer use `ApiEdition`.
  A slug is only unique within an edition, so every single-article call carries `?edition=`.
- **Files.** `cover_image` (news), `image` (ads, photo of the day) and `logo`/`logo_dark`
  (company details) are Django `ImageField`s: a write that
  carries a `File` is sent as multipart by `toRequestBody()` (`src/lib/api-client.ts`), every
  other write as JSON.
- **Errors.** A rejected write throws `ApiError` with DRF's body as `payload`;
  `apiErrorMessage()` turns that into the one line a form shows.

### `features/news/api.ts` — articles, categories, comments

| Function | Endpoint | Method | Auth | Notes |
|---|---|---|---|---|
| `getNewsFeed` | `/news/` | GET | optional | Location-ranked feed of published articles — `ward`, `category` (a parent category includes its children), `scope_level`, `search`, `page(_size)`, always scoped by `edition`. |
| `getBreakingNews` | `/news/breaking/` | GET | none | The edition's 3 newest published breaking headlines (`is_breaking`), newest first by `breaking_at`; not paginated. `/news/` leaves these out, and leaves out any breaking story with no body yet. |
| `getFollowedStories` | `/news/followed/` | GET | none | `?slugs=a,b,c` (up to 20): the published stories a reader follows — slugs kept in the `np_followed_<edition>` cookie by `followStory`/`unfollowStory`, no login. Unlike `/news/`, includes headline-only breaking stories (empty `excerpt` = details not out yet); doesn't count as a view. Not paginated. |
| `getBannerNews` | `/news/banner/` | GET | none | The edition's homepage banner: its 3 newest published stories flagged `is_banner` (any category), newest first by `banner_at`; not paginated. `/news/` leaves these out while they are on the banner. `is_banner` needs a cover image and can't be combined with `is_breaking`; it still goes through review, and `banner_at` is stamped on publish/approval. |
| `getNewsForEvent` | `/news/` (repeated) | GET | optional | One `search` call per festival/event term, merged here; powers the calendar's "News about this day". |
| `getNewsBySlug` | `/news/{slug}/` | GET | optional | Full article detail, cached 5 min. With a reporter's token it also returns their unpublished articles (preview). |
| `getNewsForEditing` | `/news/{slug}/` | GET | required | Same article, never cached — what the editor opens on. |
| `getMyArticles` | `/news/mine/` | GET | required (reporter+) | The caller's own articles in every status — the reporter dashboard list. |
| `listAllArticles` | `/news/all/` | GET | required (superadmin) | Every article, both editions; optional `edition` / `status`. |
| `getCategories` | `/categories/` | GET | none | Category tree (top-level + children), scoped by `edition`. Each carries `show_in_menu` and `menu_order` — the header menu (and the start of the footer list) is the `show_in_menu` ones by `menu_order` (`components/layout/sections.ts`). Cached 1 h under the `categories` tag, which the category actions expire. |
| `createCategory` | `/categories/` | POST | required (superadmin) | `{ name, name_np, slug, parent, edition, show_in_menu, menu_order }`. A blank `slug` is derived from `name` (a Nepali-only name has none to derive — send one). `slug` is unique per edition; `parent` must be a top-level category of the same edition. |
| `updateCategory` | `/categories/{id}/?edition=` | PATCH | required (superadmin) | Same fields, partial. `?edition=` is required — the lookup is scoped to that edition's categories. A category that has children can't be given a parent. |
| `deleteCategory` | `/categories/{id}/?edition=` | DELETE | required (superadmin) | Refused (400) while the category, or one of its children, still has articles — `News.category` cascades, so deleting it would delete them. |
| `getComments` | `/news/{slug}/comments/` | GET | none | Approved comments for one article. |
| `postComment` | `/news/{slug}/comments/` | POST | required | Created as `pending` — invisible until a superadmin approves it. |
| `createNews` | `/news/` | POST | required (reporter+) | Slug is generated from the title when omitted. `body` may be empty only when `is_breaking` is true (a headline-only breaking story). The article takes the reporter's own edition; the `edition` sent only decides it for a superadmin. Answers with the full `NewsDetail`. |
| `updateNews` | `/news/{slug}/` | PATCH | required (author or superadmin) | Partial; `undefined` fields are left unchanged. On a breaking story, new `body`/`body_np` from anyone but a superadmin is held as `details_body`/`details_body_np` with `details_status: 'pending_review'` (the live headline is untouched) until a reviewer approves it. |
| `deleteNews` | `/news/{slug}/` | DELETE | required (author or superadmin) | |
| `getReviewQueue` | `/news/review-queue/` | GET | required (district/national reporter or superadmin — not international) | `pending_review` articles — and live breaking headlines whose details are `pending_review` — the caller may decide: their own edition and district (plus ward-less stories); everything for a superadmin. A ward reporter's go to their district reporter and the superadmin; a district/national/international reporter's to the superadmin only. |
| `reviewArticle` | `/news/{slug}/review/` | POST | required (district reporter or superadmin) | `{ decision, note }` with `decision` = `approved` or `rejected` — publishes or rejects, and records `reviewed_by` / `review_note`. For breaking details under review, approving moves them into `body`/`body_np`; rejecting sets `details_status: 'rejected'` and leaves the headline live. 404 for an article outside the caller's queue. |
| `listAllComments` | `/comments/` | GET | required (superadmin) | Moderation queue — every comment, every status; filterable by `status`. |
| `moderateComment` | `/comments/{id}/` | PATCH | required (superadmin) | `{ status }` only; the body can't be edited. |

### `features/accounts/api.ts` — auth, profile, user management

| Function | Endpoint | Method | Auth | Notes |
|---|---|---|---|---|
| `register` | `/auth/register/` | POST | none | Creates a reader account for one `edition` and returns tokens. |
| `login` | `/auth/login/` | POST | none | Validated by `(email, edition)`, not a bare email lookup. |
| `adminLogin` | `/auth/admin/login/` | POST | none | Superadmin — no edition, manages both. |
| `googleLogin` | `/auth/google/` | POST | none | `{credential, edition}` — Google ID token from "Continue with Google"; answers like `login`. |
| `refreshTokens` | `/auth/refresh/` | POST | refresh token | Called from `src/proxy.ts`, per session scope. Refresh tokens **rotate**: the response carries a new one and the old one is blacklisted, so both cookies are rewritten. |
| `logout` | `/auth/logout/` | POST | required | Blacklists the refresh token server-side. |
| `getMe` | `/me/` | GET | required | |
| `updateMe` | `/me/` | PATCH | required | Used by the ward picker to sync `ward` when logged in, and by a reporter's account page to set `bio` — their "Our team" description (max 1000 chars; 400 for anyone without a reporter profile). |
| `listUsers` | `/accounts/users/` | GET | required (superadmin) | Every account in both editions. |
| `updateUser` | `/accounts/users/{id}/` | PATCH | required (superadmin) | `role`, `is_active`, `reporter_level` (`ward` / `district`), `bio` (a reporter's "Our team" description). Django refuses a superadmin demoting or deactivating themselves. |
| `getTeam` | `/team/` | GET | none | The "Our team" page: the Editor-in-Chief first (`is_editor_in_chief` — a reporter whose designation is "Editor-in-Chief"/"Chief Editor", else the superadmin standing in, with empty profile fields), then the edition's active reporters (set up by the superadmin), most senior level first — national, international, district, ward. Only byline-level fields (`full_name(_np)`, `photo`, `designation`, `level`, `bio`, `social_links`); no email/phone. Requires `edition`; not paginated. |
| `getTeamMember` | `/team/{id}/` | GET | none | One reporter's public profile. 404 outside the `edition`, for an inactive account or a non-reporter. |

### `features/media/api.ts` — podcasts / radio / TV / video

| Function | Endpoint | Method | Auth | Notes |
|---|---|---|---|---|
| `getMediaList` | `/media/` | GET | none | Filterable by `type`, scoped by `edition`. |
| `getMediaDetail` | `/media/{id}/` | GET | none | |
| `getPhotoOfTheDay` | `/photo-of-the-day/today/` | GET | optional | Scoped by `edition`. The newest photo whose `published_at` has passed. Image + location + publish time only (no title/caption), plus `like_count`, `comment_count` and `liked` (the token's reader; `false` anonymously — so a logged-in fetch is `no-store`). `null` on 404 — no photos yet. Shown on the home (below Entertainment), calendar, rashifal and photo-of-the-day pages. |
| `getPhotoById` | `/photo-of-the-day/{id}/` | GET | optional | One published photo; `null` on 404 (missing or still scheduled). |
| `getPhotoOfTheDayArchive` | `/photo-of-the-day/` | GET | none | Paginated, newest first, scoped by `edition`. Scheduled photos are excluded. |
| `setPhotoLiked` | `/photo-of-the-day/{id}/like/` | POST / DELETE | required | POST likes, DELETE unlikes — idempotent. Returns `{ liked, like_count }`. |
| `getPhotoComments` | `/photo-of-the-day/{id}/comments/` | GET | none | Every comment, newest first, unpaginated. |
| `postPhotoComment` | `/photo-of-the-day/{id}/comments/` | POST | required | `{ body }`. Live immediately — no review queue; a superadmin deletes abusive ones in the Django admin. |
| `listAllPhotosOfTheDay` | `/photo-of-the-day/all/` | GET | required (superadmin) | Management list — both editions, scheduled photos included. |
| `createPhotoOfTheDay` | `/photo-of-the-day/` | POST | required (superadmin) | Multipart: `image`, `edition`, `location`, `location_np`, optional `published_at` (omitted = now; future = scheduled). |
| `deletePhotoOfTheDay` | `/photo-of-the-day/{id}/` | DELETE | required (superadmin) | |

### `features/calendar/api.ts` — BS calendar, rashifal

| Function | Endpoint | Method | Auth | Notes |
|---|---|---|---|---|
| `getCalendarDay` | `/calendar/{bsDate}/` | GET | none | Tithi/event text for one day — always Nepali, independent of the site's edition. Resolves to `null` (not an error) when Django has no row for that day; the page falls back to the locally computed panchang. |
| `getCalendarDays` | `/calendar/?from=&to=` | GET | none | Every row in an inclusive Gregorian date range (max 62 days), unpaginated — one request for a whole month grid. |
| `getRashifal` | `/rashifal/` | GET | none | Horoscope readings, filterable by `sign`, `period` (`daily`/`weekly`/`monthly`) and `date` — always pass `nepalTodayIso()` (`lib/format.ts`), the Nepal-local day. Today's 36 readings always exist: Django fills gaps from its template generator, then replaces the English text with a live API's in the background (`source` says which). `prediction_np` is always generated — no free Nepali horoscope API exists. Cached 5 min. |

### `features/ads/api.ts` — ad slots

| Function | Endpoint | Method | Auth | Notes |
|---|---|---|---|---|
| `getAds` | `/ads/` | GET | none | Filtered by `slot` + `edition`; only active ads inside their date window. |
| `trackAdClick` | `/ads/{id}/click/` | POST | none | |
| `listAllAds` | `/ads/all/` | GET | required (superadmin) | Management list — paused and out-of-window ads included. |
| `createAd` | `/ads/` | POST | required (superadmin) | Multipart: `image` is a required file; `edition` picks which edition it runs in. |
| `updateAd` | `/ads/{id}/` | PATCH | required (superadmin) | |
| `deleteAd` | `/ads/{id}/` | DELETE | required (superadmin) | |

The backend also exposes `/notifications/` (inbox list + `mark_read`), which this app does not
use yet — there is no `features/notifications` module or bell/inbox UI (`CLAUDE.md` §6 item 8).

### `features/locations/api.ts` — provinces → districts → municipalities → wards

Used by the article form's scope fields (`NewsLocationFields`) and `/[edition]/me`. Geography is not
edition-scoped — same hierarchy for both `en` and `ne`.

| Function | Endpoint | Method | Auth | Notes |
|---|---|---|---|---|
| `listProvinces` | `/locations/provinces/` | GET | none | Cached 24h — this data rarely changes. |
| `listDistricts` | `/locations/districts/` | GET | none | Filterable by `province`. |
| `listMunicipalities` | `/locations/municipalities/` | GET | none | Filterable by `district`. |
| `listWards` | `/locations/wards/` | GET | none | Filterable by `municipality`. |
| `getWardLocation` | `/locations/{wards,municipalities,districts,provinces}/{id}/` | GET | none | Walks one ward id up its chain, for showing a saved location by name. |

Every list asks for `page_size=100`, since each feeds a `<select>` that must show all of a
parent's children.

`features/locations/actions.ts` wraps the three filtered lists as Server Actions
(`fetchDistrictsAction`/`fetchMunicipalitiesAction`/`fetchWardsAction`) for the article form's
cascading `<select>`s.

### `features/feedback/api.ts` — reader feedback, contact enquiries, site branding

| Function | Endpoint | Method | Auth | Notes |
|---|---|---|---|---|
| `submitFeedback` | `/feedback/` | POST | none | `{ name, email, message, edition }` — name and email optional. Read by staff in the Django admin. |
| `submitEnquiry` | `/contact/` | POST | none | "Contact us": `{ name, email, phone, subject, message, edition }` — phone optional. |
| `listEnquiries` | `/enquiries/` | GET | superadmin | Enquiries inbox, both editions, newest first; filterable by `is_read`, `edition`. |
| `setEnquiryRead` | `/enquiries/{id}/` | PATCH | superadmin | `{ is_read }` — the only writable field. |
| `deleteEnquiry` | `/enquiries/{id}/` | DELETE | superadmin | |
| `getCompanyDetails` | `/company-details/` | GET | none | The one site-wide row, for the contact page and the dashboard form. Not cached. |
| `getSiteBranding` | `/company-details/` | GET | none | The same row for the site chrome — read through `getBranding()` (`features/feedback/branding.ts`) by the root and edition layouts, Header, Footer, RSS and sitemap. It sets `siteName()` (`lib/format.ts`) to `name`/`name_np` and the structured-data social links (`lib/seo.ts`); falls back to the bundled name/logo/links if Django is unreachable. Cached 1 h under the `company-details` tag. |
| `updateCompanyDetails` | `/company-details/` | PATCH | superadmin | `{ name, name_np, phone, email, address, address_np, location, location_np, tagline, tagline_np, facebook_url, instagram_url, twitter_url, logo, logo_dark }` — only `name` is required. `name` is the site name everywhere; `tagline`, `email` and the `*_url` links are the footer's (a blank link hides its icon); `logo` is the header logo and `logo_dark` the footer/dark-mode one (falls back to `logo`; null on both = the bundled logos). Multipart when a logo file is sent; `null` clears a logo. The action expires `company-details` and re-renders every page. |

### `features/notes/api.ts` — "My notes" (reader's private notes)

| Function | Endpoint | Method | Auth | Notes |
|---|---|---|---|---|
| `listNotes` | `/notes/` | GET | required | Own notes only, newest-edited first. `?date=YYYY-MM-DD` (AD) for one calendar day; paginated. |
| `getNote` | `/notes/{id}/` | GET | required | Another user's note is a 404. |
| `createNote` | `/notes/` | POST | required | `{ title, body, date }` — title optional, `date` optional AD date that pins it to the calendar. |
| `updateNote` | `/notes/{id}/` | PATCH | required | Same fields as create. |
| `deleteNote` | `/notes/{id}/` | DELETE | required | 204. |

---

## 2. Third-party APIs (not Django)

These power the calendar page's "today" widget (BS date, panchang, weather, reader's place
name) and deliberately bypass `apiFetch`/`API_BASE_URL` entirely — see the comment in
`src/lib/weather.ts`: *"Open-Meteo (free, no key) — not Django, so this deliberately doesn't
go through apiFetch."*

| Service | Used by | Endpoint | Key required | What it gives us |
|---|---|---|---|---|
| **Open-Meteo** | `src/lib/weather.ts` | `https://api.open-meteo.com/v1/forecast` | No | Current temperature + WMO weather code for a lat/lon. Response cached 15 min, both via Next's `fetch` cache and an in-memory `Map` (route handlers don't reliably honor `revalidate` in dev). |
| **Photon** (Komoot) | `src/lib/geocode.ts` | `https://photon.komoot.io/reverse` | No | English city/town name for a lat/lon — used because it names the *city*, not the borough. |
| **Nominatim** (OpenStreetMap) | `src/lib/geocode.ts` | `https://nominatim.openstreetmap.org/reverse` | No | Nepali place name (`accept-language=ne`) plus the English fallback and country, for the "abroad" case (`City, Country`). Cached 24h. Requires a real `User-Agent` header, which `geocode.ts` sets. |

Both geocoders are queried in parallel and merged: Photon supplies the English city name,
Nominatim supplies the Nepali one (and the country, for readers outside Nepal).

### Our own route handlers wrapping them

| Route | Query params | Returns | Notes |
|---|---|---|---|
| `GET /api/today` | `?lat=&lon=` (optional) | `TodayResponse` (`src/types/today.ts`) — Nepal time, BS date, Nepal Sambat, panchang (tithi/yoga/karana/nakshatra/sunrise/holiday), weather, and the resolved place, both Devanagari- and English-formatted. | Not cached itself (`Cache-Control: no-store`) — the clock fields tick every second; the slow parts (weather, place name) are cached inside `lib/weather.ts`/`lib/geocode.ts`. Falls back to Kathmandu when no position is given. |
| `GET /api/place` | `?lat=&lon=` (optional) | `{ name, nameEn, timeZone }`, or `404 { error: "place_unavailable" }` | Powers the header's location label + clock. Cached 5 min per response (`Cache-Control: private, max-age=300`). |

Both read the caller's position via `readPosition()` (`src/lib/position.ts`): explicit
`?lat=&lon=` query params win, falling back to the hosting platform's IP-geolocation headers
(`x-vercel-ip-latitude`/`cf-iplatitude` and their longitude counterparts), rounded to ~110 m so
an exact position is never forwarded to Photon/Nominatim.

---

## Where to look next

- Endpoint shapes (request/response types) live in each domain's `features/<domain>/types.ts`,
  one file per backend serializer (`CLAUDE.md` §5).
- The live schema is browsable at `http://127.0.0.1:8000/api/docs/` (Swagger) while the backend
  is running.
- `ARCHITECTURE.md` §3 explains *why* the browser never calls Django directly (no CORS on the
  backend, keeps JWTs out of client-reachable storage).
