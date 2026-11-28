import 'server-only';
import { cookies } from 'next/headers';
import { ACCESS_MAX_AGE, accessCookie, REFRESH_MAX_AGE, refreshCookie, SESSION_COOKIE_OPTIONS } from '@/lib/config';
import { EDITIONS } from '@/lib/edition';
import { getMe } from './api';

/** Django accepts the edition-less superadmin's credentials on /en/login and
 * /np/login too, so a superadmin can end up holding an *edition* cookie pair
 * while `/dashboard/superadmin` only reads the `admin` pair. This moves such a
 * session over to the `admin` scope (moved, not copied: refresh tokens rotate
 * and work once, so two scopes must never share one). Only a token whose
 * owner Django confirms is a superadmin is moved. Returns whether an admin
 * session now exists. Call only where cookies may be set (Route Handler /
 * Server Action). */
export async function promoteEditionSuperadminSession(): Promise<boolean> {
  const store = await cookies();
  if (store.get(accessCookie('admin'))?.value) return true;

  for (const edition of EDITIONS) {
    const access = store.get(accessCookie(edition))?.value;
    const refresh = store.get(refreshCookie(edition))?.value;
    if (!access || !refresh) continue;

    const me = await getMe(access).catch(() => null);
    if (me?.role?.name !== 'superadmin') continue;

    store.set(accessCookie('admin'), access, { ...SESSION_COOKIE_OPTIONS, maxAge: ACCESS_MAX_AGE });
    store.set(refreshCookie('admin'), refresh, { ...SESSION_COOKIE_OPTIONS, maxAge: REFRESH_MAX_AGE });
    store.delete(accessCookie(edition));
    store.delete(refreshCookie(edition));
    return true;
  }
  return false;
}
