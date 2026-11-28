'use client';

import Link from 'next/link';
import { useState } from 'react';
import { festivalLabelEn } from '@/features/calendar/festival-labels';
import type { UpcomingSpecialDay } from '@/features/calendar/upcoming-events';
import { pickBilingual, plural, toDevanagariDigits, type Lang } from '@/lib/format';
import { editionHref, type Edition } from '@/lib/edition';

type Tab = 'festivals' | 'holidays' | 'today';

/** Hamro-Patro-style "upcoming festivals" sidebar widget: each entry's event
 * name(s), tithi, BS/AD date and how many days away it is. Tithi and event
 * names have no English form (see day-events.ts), so English mode falls back
 * to known festival names only (festival-labels.ts) and drops the tithi line
 * — the same rule the rest of /calendar follows. */
export function UpcomingEventsWidget({ days, lang, edition }: { days: UpcomingSpecialDay[]; lang: Lang; edition: Edition }) {
  const [tab, setTab] = useState<Tab>('festivals');

  const holidays = days.filter((d) => d.isHoliday);
  const today = days.find((d) => d.daysAhead === 0) ?? null;
  const shown = tab === 'holidays' ? holidays : tab === 'today' ? (today ? [today] : []) : days;

  const tabs: { key: Tab; label: string }[] = [
    { key: 'festivals', label: pickBilingual('Festivals', 'पर्वहरू', lang) },
    { key: 'holidays', label: pickBilingual('Holidays', 'आगामी बिदा', lang) },
    { key: 'today', label: pickBilingual('Today', 'आज', lang) },
  ];

  return (
    <div className="rounded-xl border border-neutral-200 bg-white shadow-sm dark:border-neutral-800 dark:bg-neutral-950">
      <div className="flex border-b border-neutral-200 dark:border-neutral-800">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`flex-1 px-1.5 py-3 text-center text-sm font-semibold transition-colors ${
              tab === t.key
                ? 'border-b-2 border-brand text-brand'
                : 'text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <ul className="max-h-[42rem] divide-y divide-neutral-100 overflow-y-auto dark:divide-neutral-900">
        {shown.length === 0 && (
          <li className="p-4 text-center text-sm text-neutral-500">{pickBilingual('Nothing coming up', 'केही फेला परेन', lang)}</li>
        )}
        {shown.map((d) => {
          const eventLabel = lang === 'en' ? d.events.map((e) => festivalLabelEn(e)).find(Boolean) : d.events.join(' / ');
          if (lang === 'en' && !eventLabel && !d.isHoliday) return null;
          return (
            <li key={d.bsKey}>
              <Link
                href={editionHref(edition, `/calendar/${d.bsKey}`)}
                className="block space-y-1.5 px-5 py-5 transition-colors hover:bg-neutral-50 dark:hover:bg-neutral-900"
              >
                <p className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                  {eventLabel || pickBilingual('Public holiday', 'सार्वजनिक बिदा', lang)}
                </p>
                {lang === 'np' && d.tithi && <p className="text-base text-neutral-600 dark:text-neutral-400">{d.tithi}</p>}
                {lang === 'np' && <p className="text-sm text-neutral-500 dark:text-neutral-500">{d.bsShort}</p>}
                <p className="text-sm text-neutral-400 dark:text-neutral-600">{d.adLabel}</p>
                <p className="text-sm font-semibold text-brand">
                  {d.daysAhead === 0
                    ? pickBilingual('Today', 'आज', lang)
                    : pickBilingual(
                        `${d.daysAhead} ${plural(d.daysAhead, 'day', 'days')} away`,
                        `${toDevanagariDigits(d.daysAhead)} दिन अगाडि`,
                        lang,
                      )}
                </p>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
