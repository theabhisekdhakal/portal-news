import 'server-only';

export interface Position {
  latitude: number;
  longitude: number;
}

/** Reads the reader's position from a request. Returns undefined unless both values are valid.
 * Rounds to 3 decimals (~110 m): fine enough to tell neighbouring municipalities apart (Kupondole
 * is Lalitpur, a block away across the river is Kathmandu), coarse enough not to pass an exact
 * position on to third parties. */
export function readPosition(params: URLSearchParams, headers: Headers): Position | undefined {
  // Explicit coordinates win (the browser's Geolocation or an IP guess made client-side). Without
  // them, use the host's own IP-location headers (Vercel / Cloudflare) so a visitor sees their
  // city even before — or without — granting permission. Neither present: caller falls back.
  const lat = params.get('lat') ?? headers.get('x-vercel-ip-latitude') ?? headers.get('cf-iplatitude');
  const lon = params.get('lon') ?? headers.get('x-vercel-ip-longitude') ?? headers.get('cf-iplongitude');
  if (lat === null || lon === null) return undefined;
  const latitude = Number(lat);
  const longitude = Number(lon);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return undefined;
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return undefined;
  return { latitude: Math.round(latitude * 1000) / 1000, longitude: Math.round(longitude * 1000) / 1000 };
}
