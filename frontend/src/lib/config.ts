import type { Edition, SessionScope } from './edition';

/**
 * Server-only. The Django API is only ever called from the Next.js server
 * (Server Components, Route Handlers, Server Actions) — see ARCHITECTURE.md
 * §3. Nothing here is prefixed NEXT_PUBLIC_ because the browser never talks
 * to Django directly, which sidesteps CORS entirely (Django has none configured).
 */
export const API_BASE_URL = (process.env.API_BASE_URL || 'http://127.0.0.1:8000/api/v1').replace(/\/+$/, '');

/** The site's name in each edition's language — the masthead, every page
 * title (`%s | Nepali Awaz`), share previews and the JSON-LD publisher. Fixed
 * rather than env-driven: it is the brand Google shows, not a deploy setting.
 * Pick one by language with `siteName()` in lib/format.ts. */
export const SITE_NAME = 'Nepali Awaz';
export const SITE_NAME_NP = 'नेपाली आवाज';

/** Brand images in public/: the square logo (schema.org publisher logo,
 * must be at least 112x112) and the default share card for pages and
 * articles without an image of their own. */
export const SITE_LOGO = { path: '/logo.png', width: 512, height: 512 } as const;
export const DEFAULT_SHARE_IMAGE = { path: '/og-default.png', width: 1200, height: 630 } as const;

/** Public origin of this site as readers and crawlers reach it (scheme + host
 * [+ port], no trailing slash) — the root layout's `metadataBase`, and the base
 * of every canonical / share / JSON-LD URL (lib/seo.ts). Read at runtime like
 * API_BASE_URL (not NEXT_PUBLIC_, which would be frozen into the image at
 * build time), so one image works on any domain. */
export const SITE_URL = (process.env.SITE_URL || 'https://nepaliawaz.com').replace(/\/+$/, '');

/** OAuth web client ID for "Continue with Google" (components/accounts/
 * GoogleSignInButton.tsx); the login/register pages hide the button when it's
 * empty. Must match the backend's GOOGLE_CLIENT_ID. Read at request time
 * through a dynamic `process.env` lookup, which Next.js does not inline (see
 * node_modules/next/dist/docs/01-app/02-guides/environment-variables.md), so
 * like SITE_URL it can be set on the running container without a rebuild —
 * the pages pass it down to the button as a prop. Call only from the server. */
export function googleClientId(): string {
  const env = process.env;
  return (env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? '').trim();
}

/**
 * Footer "Follow us" links. Server-only (rendered once in Footer.tsx, never
 * read by client JS). Defaults are the site's own profiles; an env var
 * overrides any of them.
 */
export const SOCIAL_LINKS = {
  facebook: process.env.FACEBOOK_URL || 'https://www.facebook.com/profile.php?id=61595607674998',
  instagram: process.env.INSTAGRAM_URL || 'https://www.instagram.com/awaznepali383/',
  twitter: process.env.TWITTER_URL || 'https://x.com/NepaliAwaz915',
};

/** Site contact address shown in the footer. Server-only, like SOCIAL_LINKS. */
export const CONTACT_EMAIL = process.env.CONTACT_EMAIL || 'awaznepali383@gmail.com';
/** Cookie names for the BFF auth session — see src/lib/session.ts. One pair
 * per session scope (`en`, `ne`, `admin`) so logging into one edition — or
 * the superadmin dashboard — never authenticates the others (CLAUDE.md
 * pasted-content Phase 3). */
export function accessCookie(scope: SessionScope): string {
  return `np_access_${scope}`;
}
export function refreshCookie(scope: SessionScope): string {
  return `np_refresh_${scope}`;
}

/** Session cookie lifetimes (seconds) mirror backend `SIMPLE_JWT`'s
 * ACCESS_TOKEN_LIFETIME / REFRESH_TOKEN_LIFETIME — see backend/core/settings.py. */
export const ACCESS_MAX_AGE = 60 * 30;
export const REFRESH_MAX_AGE = 60 * 60 * 24 * 7;
/** httpOnly so the tokens are never readable by client JS — ARCHITECTURE.md §5. */
export const SESSION_COOKIE_OPTIONS = { httpOnly: true, sameSite: 'lax', path: '/' } as const;

/** Request header src/proxy.ts sets to the request's pathname, so code with
 * no `params` to go on (the root layout's `<html lang>`, the edition layout's
 * default canonical) knows which page it is rendering — see lib/seo.ts. */
export const PATHNAME_HEADER = 'x-pathname';

export const WARD_COOKIE = 'np_ward';
/** Reader's chosen colour theme — see lib/session.ts and app/layout.tsx's `data-theme`. */
export const THEME_COOKIE = 'np_theme';
/** Reader's chosen clock format (12-hour vs 24-hour) — see components/layout/Clock.tsx. */
export const TIME_FORMAT_COOKIE = 'np_time_format';

/** Breaking stories an (anonymous or logged-in) reader follows in one edition:
 * comma-separated slugs, newest follow first — see features/news/actions.ts
 * `followStory` and components/news/FollowedStories.tsx. */
export function followedCookie(edition: Edition): string {
  return `np_followed_${edition}`;
}
/** Matches backend news/selectors.py::FOLLOWED_LIMIT. */
export const FOLLOWED_LIMIT = 20;
