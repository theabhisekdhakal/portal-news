/**
 * Client-side: where the reader is, kept live. One shared store for the header's place label, the
 * header clock and the Today widget, so the browser is asked once and all of them agree.
 *
 * Two position sources run at the same time:
 *  - a city-level guess from the reader's IP — answers within a second, needs no permission, so
 *    a place shows up immediately (and is the fallback if permission is refused, the OS has
 *    location off, or the page isn't a secure context: plain http on a non-localhost address);
 *  - the browser's Geolocation `watchPosition` — precise, and keeps reporting as the reader
 *    moves. When it answers it replaces the IP guess for good. It starts silently when the
 *    permission is already granted; otherwise only `requestPreciseLocation()` (a click) prompts,
 *    since prompting on page load gets the site auto-blocked by Chrome.
 *
 * Each position is then named and given its timezone by `/web-api/place`.
 */
import { useSyncExternalStore } from 'react';

export interface ReaderPosition {
  lat: number;
  lon: number;
  /** `gps` = the browser's own fix; `ip` = a city-level guess. */
  source: 'gps' | 'ip';
}

/** Where the reader is, named, with the timezone that drives the clocks and the current weather
 * there (all from `/web-api/place`). */
export interface ReaderPlace {
  name: string; // Nepali
  nameEn: string;
  /** IANA timezone ("Asia/Tokyo"); null when it couldn't be determined — clocks then use the device's. */
  timeZone: string | null;
  /** Null when Open-Meteo is down/slow — the header clock just omits the weather then. */
  weather: { temperatureC: number; weatherCode: number } | null;
}

// Free, keyless, HTTPS, CORS-enabled IP → coordinates.
const IP_LOOKUP_URL = 'https://ipwho.is/?fields=success,latitude,longitude';

// Matches Open-Meteo's own update interval and lib/weather.ts's cache lifetime — refetching any
// sooner would just replay the same cached reading. Keeps the header clock's weather (and anything
// else reading `useReaderPlace()`) current even when the reader hasn't physically moved.
const WEATHER_REFRESH_MS = 15 * 60_000;

/** ~110 m: smaller movements don't change the town or municipality, so they aren't re-looked-up. */
const round = (n: number) => Math.round(n * 1000) / 1000;

let current: ReaderPosition | null = null;
let place: ReaderPlace | null = null;
const listeners = new Set<() => void>();
let stop: (() => void) | null = null;

const notify = () => listeners.forEach((listener) => listener());

/** Names the position (and finds its timezone). With no position it still asks: the host's
 * IP-location headers (Vercel / Cloudflare) can answer on their own. */
async function loadPlace(position: ReaderPosition | null) {
  const query = position ? `?lat=${position.lat}&lon=${position.lon}` : '';
  try {
    const response = await fetch(`/web-api/place${query}`);
    if (!response.ok) return;
    const found = (await response.json()) as ReaderPlace;
    // The reader may have moved (or a better fix arrived) while this was in flight.
    if (position !== current) return;
    place = found;
    notify();
  } catch {
    // Keep the last known place; the next position change retries.
  }
}

function publish(next: ReaderPosition) {
  // A guess never overrides a real fix, and sub-100 m jitter isn't a change.
  if (current?.source === 'gps' && next.source === 'ip') return;
  if (current && current.source === next.source && round(current.lat) === round(next.lat) && round(current.lon) === round(next.lon)) return;
  current = next;
  notify();
  void loadPlace(next);
}

/** Publishes the IP-based guess; resolves to whether there was one. */
async function guessFromIp(isCancelled: () => boolean): Promise<boolean> {
  try {
    const response = await fetch(IP_LOOKUP_URL, { signal: AbortSignal.timeout(6_000) });
    const body = (await response.json()) as { success?: boolean; latitude?: number; longitude?: number };
    if (!isCancelled() && body.success && typeof body.latitude === 'number' && typeof body.longitude === 'number') {
      publish({ lat: body.latitude, lon: body.longitude, source: 'ip' });
      return true;
    }
  } catch {
    // No guess; the browser fix (if any) is still coming.
  }
  return false;
}

let watchId: number | null = null;

/** Starts the browser's own position watch (prompting if needed). Idempotent. */
function watchBrowserPosition() {
  if (watchId !== null || typeof navigator === 'undefined' || !('geolocation' in navigator)) return;
  watchId = navigator.geolocation.watchPosition(
    ({ coords }) => publish({ lat: coords.latitude, lon: coords.longitude, source: 'gps' }),
    (error) => {
      console.info(`[location] browser location unavailable (${error.message}); using the IP-based guess`);
      if (error.code === error.PERMISSION_DENIED) permission = 'denied';
      if (watchId !== null) navigator.geolocation.clearWatch(watchId);
      watchId = null;
      notify();
    },
    // Coarse accuracy is enough for a town name and saves battery; a 5-minute-old fix is fine.
    { enableHighAccuracy: false, maximumAge: 5 * 60_000 },
  );
}

/** The browser's geolocation permission for this site, as far as it's known. */
export type LocationPermission = 'granted' | 'prompt' | 'denied' | 'unknown';
let permission: LocationPermission = 'unknown';

/** Asks for the precise location — call it from a click. Browsers (Chrome especially) auto-block
 * sites that prompt on page load without a user gesture, so the prompt only ever comes from here. */
export function requestPreciseLocation() {
  watchBrowserPosition();
}

function start() {
  let cancelled = false;
  // Only when there is no IP guess and no browser fix yet does the position-less `/web-api/place`
  // (which relies on the host's own IP headers) get a try — otherwise it would 404 on every page.
  void guessFromIp(() => cancelled).then((guessed) => {
    if (!guessed && !cancelled && current === null) void loadPlace(null);
  });

  // Already allowed: watch silently, no prompt. Otherwise wait for `requestPreciseLocation()`.
  let status: PermissionStatus | null = null;
  const onPermissionChange = () => {
    if (!status) return;
    permission = status.state;
    if (status.state === 'granted') watchBrowserPosition();
    notify();
  };
  navigator.permissions
    ?.query({ name: 'geolocation' })
    .then((result) => {
      if (cancelled) return;
      status = result;
      status.addEventListener('change', onPermissionChange);
      onPermissionChange();
    })
    .catch(() => {});

  // The position itself may not change for hours (the reader isn't moving), but the weather at
  // it does — re-resolve the same position periodically so that stays current too.
  const refresh = setInterval(() => {
    if (current) void loadPlace(current);
  }, WEATHER_REFRESH_MS);

  return () => {
    cancelled = true;
    clearInterval(refresh);
    status?.removeEventListener('change', onPermissionChange);
    if (watchId !== null) navigator.geolocation.clearWatch(watchId);
    watchId = null;
  };
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) stop = start();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      stop?.();
      stop = null;
    }
  };
}

/** The reader's current position, or `null` until the first source answers (and on the server). */
export function useReaderPosition(): ReaderPosition | null {
  return useSyncExternalStore(subscribe, () => current, () => null);
}

/** The reader's current place — name and timezone — or `null` until known (and on the server). */
export function useReaderPlace(): ReaderPlace | null {
  return useSyncExternalStore(subscribe, () => place, () => null);
}

/** The geolocation permission state (`unknown` on the server and until the browser answers). */
export function useLocationPermission(): LocationPermission {
  return useSyncExternalStore(subscribe, () => permission, () => 'unknown');
}
