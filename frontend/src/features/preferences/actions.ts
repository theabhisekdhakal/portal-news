'use server';

import { cookies } from 'next/headers';
import { THEME_COOKIE, TIME_FORMAT_COOKIE } from '@/lib/config';
import type { Theme, TimeFormat } from '@/lib/format';

const ONE_YEAR = 60 * 60 * 24 * 365;

/** Device-level display preferences (not tied to a Django account) — theme
 * and clock format. They don't redirect: a cookie set inside a Server Action
 * already re-renders the current page. */
export async function setThemeAction(theme: Theme): Promise<void> {
  const store = await cookies();
  store.set(THEME_COOKIE, theme, { sameSite: 'lax', path: '/', maxAge: ONE_YEAR });
}

export async function setTimeFormatAction(format: TimeFormat): Promise<void> {
  const store = await cookies();
  store.set(TIME_FORMAT_COOKIE, format, { sameSite: 'lax', path: '/', maxAge: ONE_YEAR });
}
