import 'server-only';
import { getPanchang } from 'nepali-calendar-panchang';
import { getNewsForEvent } from '@/features/news/api';
import type { NewsListItem } from '@/features/news/types';
import { nepalTodayIso, type Lang } from '@/lib/format';
import type { Edition } from '@/lib/edition';
import { safely } from '@/lib/safe';
import { festivalLabelEn } from './festival-labels';
import type { CalendarDay } from './types';

// Frontend-only (no backend serializer): merges the two places a day can be marked
// special — Django's `CalendarDay` (event text + is_holiday) and the panchang
// package's own festival list — so a festival still shows up when the API has no
// row for that date yet. Uses node:fs via the package, hence server-only.

export interface DayEvents {
  /** Nepali event names, de-duplicated, API event first. */
  events: string[];
  isHoliday: boolean;
  /** Worth drawing attention to: has a named event or is an official holiday. */
  isSpecial: boolean;
}

// Nepal's civil date as `YYYY-MM-DD` — what `getPanchang` expects.
export { nepalTodayIso };

function panchangEvents(adIso: string): string[] {
  try {
    return getPanchang(adIso).events;
  } catch {
    // Date outside the package's supported range — fall back to the API alone.
    return [];
  }
}

export function getDayEvents(adIso: string, day: CalendarDay | null): DayEvents {
  const names = [day?.event ?? '', ...panchangEvents(adIso)].map((e) => e.trim()).filter(Boolean);
  const events = [...new Set(names)];
  const isHoliday = Boolean(day?.is_holiday);
  return { events, isHoliday, isSpecial: events.length > 0 || isHoliday };
}

/** Nepali names plus known English names of the day's events — the search terms for its posts. */
export function eventSearchTerms({ events }: DayEvents): string[] {
  return [...new Set(events.flatMap((e) => [e, festivalLabelEn(e) ?? '']).filter(Boolean))];
}

/**
 * Where clicking a special day's date should go: the published article about that
 * festival/event (best title match, else newest), or — when nothing has been published
 * about it yet — the day's own page (/calendar/[bsDate]) with its details.
 */
export async function getEventHref(
  bsKey: string,
  dayEvents: DayEvents,
  params: { edition: Edition; ward?: number; accessToken?: string },
): Promise<string> {
  const dayPage = `/calendar/${bsKey}`;
  const terms = eventSearchTerms(dayEvents);
  if (terms.length === 0) return dayPage;

  const articles = await safely(getNewsForEvent(terms, params, 6), []);
  const inTitle = (a: NewsListItem) => terms.some((t) => a.title.includes(t) || a.title_np.includes(t));
  const best = articles.find(inTitle) ?? articles[0];
  return best ? `/news/${best.slug}` : dayPage;
}

/** Short label for the day's badge, in one language. English mode only ever shows a
 * name when it's a known major festival (festival-labels.ts) — never Nepali text. */
export function dayEventLabel({ events, isHoliday }: DayEvents, lang: Lang): string {
  if (lang === 'en') {
    const known = events.map((e) => festivalLabelEn(e)).find(Boolean);
    return known ?? (isHoliday ? 'Public holiday' : 'Special day');
  }
  return events[0] ?? (isHoliday ? 'सार्वजनिक बिदा' : 'विशेष दिन');
}
