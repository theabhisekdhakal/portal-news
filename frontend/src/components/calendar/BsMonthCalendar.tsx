import Link from 'next/link';
import { getCalendarDays } from '@/features/calendar/api';
import { getDayEvents } from '@/features/calendar/day-events';
import { festivalLabelEn } from '@/features/calendar/festival-labels';
import { bsDateKey, NepaliDate, type Lang } from '@/lib/format';
import { editionHref, type Edition } from '@/lib/edition';
import { safely } from '@/lib/safe';

const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_NP = ['आइत', 'सोम', 'मंगल', 'बुध', 'बिही', 'शुक्र', 'शनि'];
const MONTHS_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const pad = (n: number) => String(n).padStart(2, '0');

type DayCell = {
  day: number;
  dayLabel: string;
  bsKey: string;
  /** Gregorian `YYYY-MM-DD` — what the local panchang lookup (day-events.ts) needs. */
  adIso: string;
  secondaryLabel: string;
  isToday: boolean;
  isSaturday: boolean;
};

/** Month-grid calendar, hamropatro/nepalipatro-style: each cell shows a big
 * primary day number with its tithi and a secondary date underneath, today
 * highlighted, and holidays (Saturdays — Nepal's weekly holiday — plus any
 * day flagged `is_holiday` by the API, e.g. Dashain) picked out in the brand
 * color. Each cell links to the existing `/calendar/[bsDate]` detail route.
 *
 * In Nepali mode the grid follows the BS month (`year`/`month` are BS) with
 * BS primary and AD secondary. In English mode it follows the Gregorian
 * month instead (`year`/`month` are AD) with AD primary and BS secondary —
 * see `app/calendar/page.tsx` for how `year`/`month` get resolved per lang. */
export async function BsMonthCalendar({
  year,
  month, // 0-based. BS (Baisakh = 0) in Nepali mode, AD (January = 0) in English mode.
  todayBsKey,
  lang,
  edition,
}: {
  year: number;
  month: number;
  todayBsKey: string;
  lang: Lang;
  edition: Edition;
}) {
  const isEnglish = lang === 'en';

  let dayCells: DayCell[];
  let leadingBlanks: number;
  let monthLabel: string;
  let prev: { y: number; m: number };
  let next: { y: number; m: number };
  let canGoPrev: boolean;
  let canGoNext: boolean;

  if (isEnglish) {
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const first = new Date(year, month, 1);
    leadingBlanks = first.getDay();
    monthLabel = `${MONTHS_EN[month]} ${year}`;

    dayCells = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const bsDate = NepaliDate.fromEnglishDate(year, month, day);
      dayCells.push({
        day,
        dayLabel: String(day),
        bsKey: bsDateKey(bsDate),
        adIso: `${year}-${pad(month + 1)}-${pad(day)}`,
        // English mode shows only the AD date — no BS date anywhere in the cell.
        secondaryLabel: '',
        isToday: bsDateKey(bsDate) === todayBsKey,
        isSaturday: new Date(year, month, day).getDay() === 6,
      });
    }

    prev = month === 0 ? { y: year - 1, m: 11 } : { y: year, m: month - 1 };
    next = month === 11 ? { y: year + 1, m: 0 } : { y: year, m: month + 1 };
    const minAdYear = NepaliDate.minSupportedDate().getFullYear();
    const maxAdYear = NepaliDate.maxSupportedDate().getFullYear();
    canGoPrev = prev.y >= minAdYear;
    canGoNext = next.y <= maxAdYear;
  } else {
    const first = new NepaliDate(year, month, 1);
    const daysInMonth = NepaliDate.getDaysOfMonth(year, month);
    leadingBlanks = first.getDay();
    monthLabel = first.formatNepali('MMMM YYYY');

    dayCells = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new NepaliDate(year, month, day);
      dayCells.push({
        day,
        // BS day number follows the site's EN/NP toggle too — Nepali numerals in
        // Nepali mode, Western digits in English mode.
        dayLabel: date.formatNepali('D'),
        bsKey: bsDateKey(date),
        adIso: date.formatEnglishDate('YYYY-MM-DD'),
        secondaryLabel: date.formatEnglishDate('MMM D'),
        isToday: bsDateKey(date) === todayBsKey,
        isSaturday: date.getDay() === 6,
      });
    }

    prev = month === 0 ? { y: year - 1, m: 11 } : { y: year, m: month - 1 };
    next = month === 11 ? { y: year + 1, m: 0 } : { y: year, m: month + 1 };
    const minYear = NepaliDate.minSupportedNepaliDate().getYear();
    const maxYear = NepaliDate.maxSupportedNepaliDate().getYear();
    canGoPrev = prev.y >= minYear;
    canGoNext = next.y <= maxYear;
  }

  // One range lookup for the whole grid — only the days Django has an
  // editorial row for come back, the rest fall through to the panchang below.
  const dayInfos = await safely(getCalendarDays(dayCells[0].adIso, dayCells[dayCells.length - 1].adIso), []);
  const infoByBsKey = new Map(dayInfos.map((info) => [info.bs_date, info]));

  const gridCells: Array<null | (DayCell & { isHoliday: boolean; tithi: string; event: string })> = [];
  for (let i = 0; i < leadingBlanks; i++) gridCells.push(null);
  for (const c of dayCells) {
    const info = infoByBsKey.get(c.bsKey) ?? null;
    // Merges Django's per-day row with the local panchang package's own festival
    // list (day-events.ts) — the API only knows a handful of days, but
    // the panchang package has every month's festivals, so the grid stays
    // populated year-round even before Django has a row for a given date.
    const dayEvents = getDayEvents(c.adIso, info);
    gridCells.push({
      ...c,
      isHoliday: c.isSaturday || dayEvents.isHoliday,
      tithi: info?.tithi ?? '',
      event: dayEvents.events[0] ?? '',
    });
  }

  const weekdays = isEnglish ? WEEKDAYS_EN : WEEKDAYS_NP;

  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-4 sm:p-6">
      <div className="mb-4 flex items-center justify-between">
        {canGoPrev ? (
          <Link
            href={editionHref(edition, `/calendar?y=${prev.y}&m=${prev.m + 1}`)}
            className="rounded-md border border-neutral-200 px-3.5 py-2.5 text-base font-medium text-neutral-600 hover:border-brand hover:text-brand"
            aria-label="Previous month"
          >
            ←
          </Link>
        ) : (
          <span aria-hidden className="px-3.5 py-2.5 text-base text-neutral-300">
            ←
          </span>
        )}
        <h2 className="text-xl font-bold text-neutral-900 sm:text-2xl">{monthLabel}</h2>
        {canGoNext ? (
          <Link
            href={editionHref(edition, `/calendar?y=${next.y}&m=${next.m + 1}`)}
            className="rounded-md border border-neutral-200 px-3.5 py-2.5 text-base font-medium text-neutral-600 hover:border-brand hover:text-brand"
            aria-label="Next month"
          >
            →
          </Link>
        ) : (
          <span aria-hidden className="px-3.5 py-2.5 text-base text-neutral-300">
            →
          </span>
        )}
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold tracking-wide text-neutral-500 sm:gap-1.5 sm:text-sm">
        {weekdays.map((w) => (
          <div key={w} className="border-b-2 border-neutral-200 py-2">
            {w}
          </div>
        ))}
      </div>

      <div className="mt-1.5 grid grid-cols-7 gap-1 sm:gap-1.5">
        {gridCells.map((cell, i) => {
          if (cell === null) return <div key={`blank-${i}`} className="min-h-20 sm:min-h-28" />;

          // English mode never shows Nepali text: a holiday still gets marked
          // (color/border) even when its event name has no English entry.
          const eventLabel = isEnglish ? festivalLabelEn(cell.event) : cell.event;

          return (
            <Link
              key={cell.bsKey}
              href={editionHref(edition, `/calendar/${cell.bsKey}`)}
              title={eventLabel || undefined}
              className={`flex min-h-20 flex-col items-center justify-center gap-1 rounded-md border py-1.5 transition-colors sm:min-h-28 sm:py-3 ${
                cell.isToday
                  ? 'border-brand bg-brand text-white'
                  : cell.event
                    ? 'border-brand/30 bg-brand/5 text-neutral-800 hover:border-brand/60 hover:bg-brand/10'
                    : 'border-neutral-200 text-neutral-800 hover:border-brand/40 hover:bg-neutral-50'
              }`}
            >
              <span
                className={`font-bold ${isEnglish ? 'text-lg sm:text-2xl' : 'text-base sm:text-xl'} ${!cell.isToday && cell.isHoliday ? 'text-brand' : ''}`}
              >
                {cell.dayLabel}
              </span>
              {!isEnglish && cell.tithi && (
                <span
                  className={`max-w-full px-1 text-center text-xs leading-tight font-semibold break-words sm:text-base ${
                    cell.isToday ? 'text-white' : cell.isHoliday ? 'text-brand' : 'text-neutral-700'
                  }`}
                >
                  {cell.tithi}
                </span>
              )}
              {cell.secondaryLabel && (
                <span className={`text-[11px] sm:text-xs ${cell.isToday ? 'text-white/80' : 'text-neutral-400'}`}>
                  {cell.secondaryLabel}
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
