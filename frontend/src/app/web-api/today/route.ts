import { readPosition } from '@/lib/position';
import { getTodaySummary } from '@/lib/today';

/** GET /web-api/today[?lat=&lon=] — the "today" widget's data (see types/today.ts). Not cached: the
 * time fields change every second; the only slow-moving parts (weather, place name) are cached
 * inside lib/weather.ts and lib/geocode.ts. */
export async function GET(request: Request) {
  try {
    const position = readPosition(new URL(request.url).searchParams, request.headers);
    return Response.json(await getTodaySummary(new Date(), position), { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[web-api/today] failed:', error);
    return Response.json({ error: 'today_unavailable' }, { status: 500 });
  }
}
