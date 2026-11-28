import { NextResponse, type NextRequest } from 'next/server';
import { ApiError } from '@/lib/api-client';
import { ACCESS_MAX_AGE, accessCookie, PATHNAME_HEADER, REFRESH_MAX_AGE, refreshCookie, SESSION_COOKIE_OPTIONS } from '@/lib/config';
import type { SessionScope } from '@/lib/edition';
import { refreshTokens } from '@/features/accounts/api';
import type { AuthTokens } from '@/features/accounts/types';

// Refresh a little before actual expiry so a slow request never races the cutover.
const REFRESH_MARGIN_MS = 60_000;
// How long a finished rotation is remembered — see `rotate` below.
const ROTATION_MEMORY_MS = 30_000;

// One independent session per scope (CLAUDE.md pasted-content Phase 3) — a
// request can carry any subset of these cookie pairs (e.g. logged into /en
// and /admin at once), so each is refreshed on its own.
const SCOPES: SessionScope[] = ['en', 'np', 'admin'];

function decodeExpiryMs(jwt: string): number | null {
  try {
    const payload = jwt.split('.')[1];
    const json = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as { exp?: number };
    return typeof json.exp === 'number' ? json.exp * 1000 : null;
  } catch {
    return null;
  }
}

/** Django rotates refresh tokens: each one works exactly once, and using it
 * blacklists it. A browser fires several requests at once (the page, its
 * prefetches, a Server Action), all carrying the same about-to-expire cookie —
 * so every request holding the same refresh token shares one rotation here,
 * and its result is remembered briefly for the stragglers still in flight
 * with the old cookie. Without this the second request would present an
 * already-used token, get a 401, and log the reader out.
 *
 * Resolves to `null` when Django rejects the token (expired, blacklisted,
 * account deactivated); rejects when Django can't be reached at all. */
const rotations = new Map<string, Promise<AuthTokens | null>>();

function rotate(refresh: string): Promise<AuthTokens | null> {
  let rotation = rotations.get(refresh);
  if (!rotation) {
    rotation = refreshTokens(refresh).catch((error: unknown) => {
      if (error instanceof ApiError && error.status === 401) return null;
      throw error;
    });
    rotations.set(refresh, rotation);
    const forget = () => setTimeout(() => rotations.delete(refresh), ROTATION_MEMORY_MS);
    rotation.then(forget, forget);
  }
  return rotation;
}

/** Silent JWT refresh (CLAUDE.md §6 item 6): runs before every page request,
 * and swaps each scope's token pair for a fresh one when the access token is
 * missing/expiring. The new tokens are written both to the response (so the
 * browser stores them) and onto this request's own Cookie header (so the page
 * rendering right now already reads the fresh access token via `cookies()`).
 * Proxy defaults to the Node.js runtime in Next.js 16, so Buffer is available.
 * It also forwards the request's pathname as PATHNAME_HEADER on every request. */
export async function proxy(request: NextRequest) {
  const renewed: { scope: SessionScope; tokens: AuthTokens | null }[] = [];

  for (const scope of SCOPES) {
    const refresh = request.cookies.get(refreshCookie(scope))?.value;
    if (!refresh) continue;

    const access = request.cookies.get(accessCookie(scope))?.value;
    const expiresAt = access ? decodeExpiryMs(access) : null;
    const needsRefresh = !access || expiresAt === null || expiresAt - Date.now() < REFRESH_MARGIN_MS;
    if (!needsRefresh) continue;

    try {
      renewed.push({ scope, tokens: await rotate(refresh) });
    } catch {
      // Django is unreachable — keep the session as it is rather than logging
      // the reader out over an outage; the next request tries again.
    }
  }

  for (const { scope, tokens } of renewed) {
    if (tokens) {
      request.cookies.set(accessCookie(scope), tokens.access);
      request.cookies.set(refreshCookie(scope), tokens.refresh);
    } else {
      request.cookies.delete(accessCookie(scope));
      request.cookies.delete(refreshCookie(scope));
    }
  }

  // Tells the root layout (`<html lang>`) and the edition layout (default
  // canonical/hreflang) which page is rendering — layouts get no pathname.
  const headers = new Headers(request.headers);
  headers.set(PATHNAME_HEADER, request.nextUrl.pathname);
  const response = NextResponse.next({ request: { headers } });
  for (const { scope, tokens } of renewed) {
    if (tokens) {
      response.cookies.set(accessCookie(scope), tokens.access, { ...SESSION_COOKIE_OPTIONS, maxAge: ACCESS_MAX_AGE });
      response.cookies.set(refreshCookie(scope), tokens.refresh, { ...SESSION_COOKIE_OPTIONS, maxAge: REFRESH_MAX_AGE });
    } else {
      // The refresh token itself is dead — drop this scope's session so the
      // reader is treated as logged out rather than stuck with a dead cookie.
      response.cookies.delete(accessCookie(scope));
      response.cookies.delete(refreshCookie(scope));
    }
  }
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
