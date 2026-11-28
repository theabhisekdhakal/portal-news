import 'server-only';
import { adToBs, getPanchang } from 'nepali-calendar-panchang';
import { toDevanagariDigits } from '@/lib/format';

// Frontend-only (no backend serializer): the hamropatro-style "upcoming
// festivals/holidays" sidebar list, walked forward from today using the same
// panchang package day-events.ts and day-panchang.ts already use — so it's
// ready instantly and never waits on Django.

export interface UpcomingSpecialDay {
  bsKey: string;
  /** "१ असोज" — Nepali digits + month name, panchang-style. */
  bsShort: string;
  /** "17 Sep 2026" */
  adLabel: string;
  tithi: string;
  events: string[];
  isHoliday: boolean;
  daysAhead: number;
}

const AD_MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const pad = (n: number) => String(n).padStart(2, '0');

/** Every day within `days` of `fromIso` (a Nepal-local `YYYY-MM-DD`) that carries a
 * named event or is a public holiday, nearest first. */
export function getUpcomingSpecialDays(fromIso: string, days = 120): UpcomingSpecialDay[] {
  const out: UpcomingSpecialDay[] = [];
  const start = new Date(`${fromIso}T00:00:00Z`);
  for (let i = 0; i <= days; i++) {
    const ad = new Date(start.getTime() + i * 86_400_000);
    const iso = `${ad.getUTCFullYear()}-${pad(ad.getUTCMonth() + 1)}-${pad(ad.getUTCDate())}`;
    let p: ReturnType<typeof getPanchang>;
    try {
      p = getPanchang(iso);
    } catch {
      continue; // outside the package's supported range
    }
    const events = [...new Set(p.events.map((e) => e.trim()).filter(Boolean))];
    if (events.length === 0 && !p.is_holiday) continue;

    const bs = adToBs(ad);
    out.push({
      bsKey: `${bs.year}-${pad(bs.month)}-${pad(bs.day)}`,
      bsShort: `${toDevanagariDigits(bs.day)} ${bs.monthNameNp}`,
      adLabel: `${ad.getUTCDate()} ${AD_MONTHS_SHORT[ad.getUTCMonth()]} ${ad.getUTCFullYear()}`,
      tithi: p.tithi,
      events,
      isHoliday: p.is_holiday,
      daysAhead: i,
    });
  }
  return out;
}
