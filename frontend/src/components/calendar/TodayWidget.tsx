'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  formatEnglishClock,
  formatNepaliClock,
  msUntilNepalMidnight,
  pickBilingual,
  toClockInZone,
  type Lang,
  type TimeFormat,
} from '@/lib/format';
import { useReaderPlace, useReaderPosition } from '@/lib/reader-position';
import type { TodayResponse } from '@/types/today';

// Matches Open-Meteo's own update interval and lib/weather.ts's cache lifetime.
const REFRESH_MS = 15 * 60_000;


function subscribe(callback: () => void) {
  const id = setInterval(callback, 1000);
  return () => clearInterval(id);
}

// Floored to the second so repeated reads within one render return the same value.
const getSnapshot = () => Math.floor(Date.now() / 1000) * 1000;

/** 0 = "not mounted yet": the server-rendered time is already stale by the time
 * it's parsed, so until hydration the widget shows the server's formatted time. */
const getServerSnapshot = () => 0;

const dateKey = (c: { year: number; month: number; day: number }) => `${c.year}-${c.month}-${c.day}`;

/**
 * Hamro-Patro-style "today" card, in ONE language at a time (the site's EN/NP toggle):
 * Nepali mode shows the BS date, Nepal Sambat, lunar date and panchang; English mode
 * shows only the AD date, time and weather — those calendar details have no English
 * form, the same rule the rest of /calendar follows.
 *
 * `initial` is rendered on the server; the client then ticks the clock every second
 * locally and re-fetches `/web-api/today` every 15 minutes (weather) and just after Nepal's
 * midnight (BS date / tithi / yoga… change then).
 */
export function TodayWidget({
  initial,
  lang,
  timeFormat = '12',
  bare = false,
  special,
}: {
  initial: TodayResponse | null;
  lang: Lang;
  timeFormat?: TimeFormat;
  /** Set when today has a festival/event: makes the date a pulsing link to `href`. */
  special?: { href: string; label: string };
  /** Render without the card border/padding, to sit inside a card the caller already draws. */
  bare?: boolean;
}) {
  const [data, setData] = useState(initial);
  const nowMs = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  // The clock shows the time where the reader is (Nepal's for a reader in Nepal); the BS date and
  // panchang below stay Nepal's, since that calendar is Nepal's wherever it is read.
  const readerPlace = useReaderPlace();
  const timeZone = data?.location.timeZone ?? readerPlace?.timeZone ?? 'Asia/Kathmandu';
  const clock = nowMs === 0 ? null : toClockInZone(nowMs, timeZone);

  // The reader's position once the browser has granted it; until then (or if they decline)
  // the weather line stays Kathmandu's, which is what the server rendered.
  const position = useRef<{ lat: number; lon: number } | null>(null);

  const load = useCallback(async () => {
    try {
      const p = position.current;
      const query = p ? `?lat=${p.lat}&lon=${p.lon}` : '';
      const response = await fetch(`/web-api/today${query}`, { cache: 'no-store' });
      if (response.ok) setData((await response.json()) as TodayResponse);
    } catch {
      // Keep showing the last good data; the next interval retries.
    }
  }, []);

  // Follows the reader (shared with the header): the first fix, and every move after it, reloads
  // the weather/place for where they are.
  const reader = useReaderPosition();
  useEffect(() => {
    // Nothing to reload for until a position is known: the server already rendered the default.
    if (!reader) return;
    position.current = { lat: reader.lat, lon: reader.lon };
    void load();
  }, [reader, load]);

  const shownDate = data ? dateKey(data.nepalTime) : null;
  useEffect(() => {
    const refresh = setInterval(load, REFRESH_MS);
    // Nepal's date flips at 00:00 NPT: refetch just after so the date/tithi/… change
    // with the clock. With no data yet (server fetch failed), retry shortly instead.
    const rollover = setTimeout(load, shownDate ? msUntilNepalMidnight(Date.now()) + 1000 : 5000);
    return () => {
      clearInterval(refresh);
      clearTimeout(rollover);
    };
  }, [shownDate, load]);

  const card = bare
    ? 'text-neutral-800 dark:text-neutral-200'
    : 'rounded-lg border border-neutral-200 bg-white p-4 text-neutral-800 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-200';
  const heading = `${bare ? 'text-xl' : 'text-2xl'} font-bold text-neutral-950 dark:text-white`;

  // The date is always a link: accent-coloured, with an underline that draws in on hover/focus/click
  // (`.date-link`, globals.css). Normally it opens that day's page; on a festival/event day it also
  // pulses and goes to the festival's article (or the day page when none is published yet).
  const bsKey = data ? `${data.bs.year}-${String(data.bs.month).padStart(2, '0')}-${String(data.bs.day).padStart(2, '0')}` : '';
  const dateHeading = (text: string) => (
    <Link
      href={special?.href ?? `/calendar/${bsKey}`}
      title={special?.label}
      className={`${
        special ? 'event-pop -mx-2 block rounded-md bg-brand/10 px-2 py-1 hover:bg-brand/15' : 'block w-fit'
      } ${heading}`}
    >
      <span className="date-link inline-block">{text}</span>
      {special && <span className="mt-1 block w-fit rounded-full bg-brand px-2 py-0.5 text-xs font-semibold text-white">{special.label}</span>}
    </Link>
  );

  if (!data) {
    return (
      <section className={`${card} text-neutral-500`}>
        {pickBilingual("Today's date is unavailable", 'आजको मिति उपलब्ध छैन', lang)}
      </section>
    );
  }

  if (lang === 'en') {
    const { formattedEn } = data;
    // The reader's own local date, kept live (it can differ from Nepal's date for a reader abroad).
    const englishDate = clock
      ? new Date(Date.UTC(clock.year, clock.month - 1, clock.day)).toLocaleDateString('en-US', {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
          year: 'numeric',
          timeZone: 'UTC',
        })
      : null;
    return (
      <section aria-label="Today" className={card}>
        {dateHeading(englishDate ?? formattedEn.date)}
        <div className="mt-4 rounded-lg bg-neutral-50 p-3 dark:bg-neutral-900">
          <p className="text-2xl font-bold tabular-nums text-neutral-950 dark:text-white">
            {clock ? formatEnglishClock(clock, timeFormat) : formatEnglishClock(data.localTime, timeFormat)}
          </p>
          <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">🌤 {formattedEn.weatherLine}</p>
        </div>
      </section>
    );
  }

  const { formatted } = data;
  return (
    <section aria-label="आजको मिति" className={card}>
      {dateHeading(formatted.bsDate)}
      <p className="text-sm text-neutral-500 dark:text-neutral-400">{formatted.adDate}</p>
      <div className="mt-4 space-y-1 border-l-2 border-brand/40 pl-3 text-sm">
        <p className="text-base font-bold text-neutral-900 dark:text-neutral-100">{formatted.lunar}</p>
        <p className="text-neutral-600 dark:text-neutral-400">{formatted.panchang}</p>
        <p className="text-neutral-500 dark:text-neutral-500">{formatted.nepalSambat}</p>
      </div>
      <div className="mt-4 rounded-lg bg-neutral-50 p-3 dark:bg-neutral-900">
        <p className="text-xl font-bold tabular-nums text-neutral-950 dark:text-white">{clock ? formatNepaliClock(clock) : formatted.time}</p>
        <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">🌤 {formatted.weatherLine}</p>
      </div>
    </section>
  );
}
