import 'server-only';
import { cookies } from 'next/headers';
import { accessCookie, followedCookie, THEME_COOKIE, TIME_FORMAT_COOKIE, WARD_COOKIE } from './config';
import { langForEdition, type Edition, type SessionScope } from './edition';
import type { Theme, TimeFormat } from './format';

/** Reads the BFF session cookies set by features/accounts/actions.ts.
 * Use in Server Components / Server Actions to get the access token to pass
 * as `accessToken` into feature `api.ts` calls, and the reader's saved ward.
 *
 * `scope` selects which of the 3 separate session cookie pairs to read
 * (CLAUDE.md pasted-content Phase 3 — `en`/`ne`/`admin` never share a
 * session) and also drives `lang` for edition scopes (Phase 4: no more
 * separate `np_lang` preference). Pass the route's `params.edition` for any
 * edition-prefixed page, `'admin'` for `/admin/*`/`/dashboard/superadmin/*`,
 * or omit it entirely for a page that needs no access token at all (e.g. the
 * root layout, which only reads `theme`). */
export async function getSession(scope?: SessionScope) {
  const store = await cookies();
  const accessToken = scope ? store.get(accessCookie(scope))?.value : undefined;
  const wardId = store.get(WARD_COOKIE)?.value;
  const theme = store.get(THEME_COOKIE)?.value;
  const timeFormat = store.get(TIME_FORMAT_COOKIE)?.value;
  const followed = scope && scope !== 'admin' ? store.get(followedCookie(scope))?.value : undefined;
  return {
    accessToken,
    isAuthenticated: Boolean(accessToken),
    wardId: wardId ? Number(wardId) : undefined,
    lang: langForEdition(scope && scope !== 'admin' ? scope : 'en'),
    theme: (theme === 'dark' ? 'dark' : 'light') as Theme,
    timeFormat: (timeFormat === '24' ? '24' : '12') as TimeFormat,
    /** Slugs of the breaking stories this reader follows in the edition (none for `admin`). */
    followedSlugs: followed ? followed.split(',').filter(Boolean) : [],
  };
}

/** Session for the `/[edition]/dashboard/*` newsroom pages and their Server
 * Actions: the edition's own reporter session, or — when there isn't one —
 * the superadmin's. A superadmin only ever holds the edition-less `admin`
 * cookie pair, and reaches these pages from `/dashboard/superadmin/news`
 * ("Edit") to work on either edition's articles. `scope` says which cookie
 * pair the token came from (e.g. for logging out of the right one). */
export async function getStaffSession(edition: Edition) {
  const own = await getSession(edition);
  if (own.accessToken) return { ...own, scope: edition as SessionScope };

  const admin = await getSession('admin');
  return { ...own, accessToken: admin.accessToken, isAuthenticated: admin.isAuthenticated, scope: 'admin' as SessionScope };
}
