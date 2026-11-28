import 'server-only';
import type { TodayWeather } from '@/types/today';

export const KATHMANDU = {
  name: 'काठमाडौं',
  nameEn: 'Kathmandu',
  latitude: 27.7172,
  longitude: 85.324,
  timeZone: 'Asia/Kathmandu',
} as const;

/** Open-Meteo refreshes `current` every 15 minutes, so caching the upstream
 * response for that long means the clock can tick every second without ever
 * hitting Open-Meteo more than ~4×/hour per server instance. */
const REVALIDATE_SECONDS = 15 * 60;

// Open-Meteo (free, no key) — not Django, so this deliberately doesn't go through apiFetch.
const WEATHER_ENDPOINT = 'https://api.open-meteo.com/v1/forecast';

// Next's fetch cache (`revalidate` below) is not reliable for route handlers — in dev it is often
// skipped, making every /web-api/today and /web-api/place call wait ~1–2 s on Open-Meteo — so successful
// answers are also kept in memory for the same 15 minutes. Keyed by coordinates (already rounded
// by lib/position.ts), and concurrent callers for one place share one request.
const cache = new Map<string, { at: number; value: Promise<TodayWeather | null> }>();
const MAX_CACHED_PLACES = 500;

/** Current weather at a point, or null if Open-Meteo is down/slow — the widget
 * degrades to showing just the location rather than failing the whole endpoint. */
export function getWeather(latitude: number, longitude: number): Promise<TodayWeather | null> {
  const key = `${latitude},${longitude}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < REVALIDATE_SECONDS * 1000) return hit.value;

  const value = fetchWeather(latitude, longitude);
  if (cache.size >= MAX_CACHED_PLACES) cache.delete(cache.keys().next().value!); // oldest first
  cache.set(key, { at: Date.now(), value });
  // A failure must not stick for 15 minutes: drop it so the next request retries.
  void value.then((weather) => {
    if (!weather && cache.get(key)?.value === value) cache.delete(key);
  });
  return value;
}

async function fetchWeather(latitude: number, longitude: number): Promise<TodayWeather | null> {
  const url = new URL(WEATHER_ENDPOINT);
  url.searchParams.set('latitude', String(latitude));
  url.searchParams.set('longitude', String(longitude));
  url.searchParams.set('current', 'temperature_2m,weather_code');
  url.searchParams.set('timezone', 'auto');
  try {
    const response = await fetch(url, {
      next: { revalidate: REVALIDATE_SECONDS },
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) return null;
    const { current, timezone } = (await response.json()) as {
      current?: { time?: string; temperature_2m?: number; weather_code?: number };
      timezone?: string; // resolved from the coordinates by `timezone=auto`
    };
    if (typeof current?.temperature_2m !== 'number' || typeof current.weather_code !== 'number') return null;
    return {
      temperatureC: current.temperature_2m,
      weatherCode: current.weather_code,
      observedAt: current.time ?? '',
      timeZone: timezone ?? 'Asia/Kathmandu',
    };
  } catch {
    return null;
  }
}
