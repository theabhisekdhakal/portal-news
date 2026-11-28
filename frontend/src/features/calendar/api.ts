import { ApiError, apiFetch } from '@/lib/api-client';
import type { Paginated } from '@/types/api';
import type { CalendarDay, Rashifal, RashifalPeriod, RashifalSign } from './types';

/** Django's editorial row for one BS date (tithi, event, holiday flag), or
 * `null` when it has none — most days don't, and every caller already falls
 * back to the locally computed panchang (lib/day-panchang.ts), so a 404 here
 * is an ordinary answer, not an error.
 *
 * Tithi/event text is always Nepali (hamropatro-style — the BS side of the
 * calendar reads in Nepali regardless of the site's EN/NP toggle, same as
 * the AD side always reads in English), not tied to `session.lang`. */
export async function getCalendarDay(bsDate: string): Promise<CalendarDay | null> {
  try {
    return await apiFetch<CalendarDay>(`calendar/${bsDate}/`, {
      // Predictable daily change — see backend ARCHITECTURE.md §9.
      next: { revalidate: 3600 },
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

/** Every editorial row between two Gregorian (ISO) dates, inclusive — one
 * request for a whole month grid instead of one per day. */
export function getCalendarDays(fromAdIso: string, toAdIso: string) {
  return apiFetch<CalendarDay[]>('calendar/', {
    searchParams: { from: fromAdIso, to: toAdIso },
    next: { revalidate: 3600 },
  });
}

/**
 * Horoscope readings for one Nepal-local `date` (pass `nepalTodayIso()` from
 * lib/format.ts — never the server's own date). Django guarantees today's
 * rows exist: it fills any gap from its template generator, then swaps in the
 * live API's English text in the background a moment later (backend
 * calendar_app/services.py). Hence the short cache: a first-of-the-day
 * response may still carry generated English, and should not be held for long.
 */
export function getRashifal(params: { sign?: RashifalSign; period?: RashifalPeriod; date?: string } = {}) {
  return apiFetch<Paginated<Rashifal>>('rashifal/', {
    // 12 signs per period/date — one page must hold them all.
    searchParams: { ...params, page_size: 100 },
    next: { revalidate: 300 },
  });
}
