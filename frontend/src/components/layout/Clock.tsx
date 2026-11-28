'use client';

import { useSyncExternalStore } from 'react';
import { pickBilingual, toClockInZone, toDevanagariDigits, weatherCodeEn, weatherCodeNp, type Lang, type TimeFormat } from '@/lib/format';
import { useReaderPlace } from '@/lib/reader-position';

function subscribe(callback: () => void) {
  const id = setInterval(callback, 10_000);
  return () => clearInterval(id);
}

// Floored to the minute (the clock shows no seconds) so repeated reads within one render return the
// same value — a raw Date.now() differs between reads, which React treats as "changed again" and
// can loop on ("Maximum update depth exceeded") when a render is slow, e.g. a first compile.
function getSnapshot() {
  return Math.floor(Date.now() / 60_000) * 60_000;
}

/** 0 is a "not mounted yet" sentinel — a server-rendered clock would be stale
 * the instant it's cached (ISR/revalidate), so this renders nothing until the
 * client takes over, avoiding a hydration mismatch. */
function getServerSnapshot() {
  return 0;
}

/** The time where the reader actually is: their place's timezone once it is known (so a reader
 * in Tokyo sees Tokyo time even if the laptop is still set to Nepal), else the device's clock. */
export function Clock({
  lang,
  timeFormat = '12',
  className = 'hidden items-center gap-1.5 border-l text-sm 2xl:text-base border-neutral-200 pl-3 lg:flex dark:border-neutral-800',
  compact = false,
}: {
  lang: Lang;
  timeFormat?: TimeFormat;
  className?: string;
  /** Narrow header row on phones: below `sm` the weather shows only its temperature (no
   * description like "Clear sky"), so the row fits a 320–360px screen. */
  compact?: boolean;
}) {
  const nowMs = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const place = useReaderPlace();
  const timeZone = place?.timeZone ?? undefined;
  const weather = place?.weather;
  if (nowMs === 0) return null;

  const now = new Date(nowMs);
  const hour = timeZone ? toClockInZone(nowMs, timeZone).hour : now.getHours();
  const isDay = hour >= 6 && hour < 18;
  const time = now.toLocaleTimeString(lang === 'np' ? 'ne-NP' : 'en-US', {
    hour: timeFormat === '24' ? '2-digit' : 'numeric',
    minute: '2-digit',
    hour12: timeFormat === '12',
    timeZone,
  });

  const temperature = weather
    ? pickBilingual(`${Math.round(weather.temperatureC)}°C`, `${toDevanagariDigits(Math.round(weather.temperatureC))}°C`, lang)
    : null;
  const condition = weather ? pickBilingual(weatherCodeEn(weather.weatherCode), weatherCodeNp(weather.weatherCode), lang) : null;

  return (
    <span className={className}>
      <span aria-hidden>{isDay ? '☀️' : '🌙'}</span>
      <span>{time}</span>
      {temperature && (
        <span className={`flex items-center gap-1 border-l border-neutral-200 dark:border-neutral-800 ${compact ? 'pl-2 sm:pl-3' : 'pl-3'}`}>
          <span aria-hidden>🌤</span>
          <span>
            {temperature}
            <span className={compact ? 'hidden sm:inline' : undefined}> {condition}</span>
          </span>
        </span>
      )}
    </span>
  );
}
