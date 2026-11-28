import { reverseGeocode } from '@/lib/geocode';
import { readPosition } from '@/lib/position';
import { getWeather } from '@/lib/weather';

/** GET /web-api/place[?lat=&lon=] — where the reader is: the place's name in both languages, its
 * IANA timezone, and its current weather (all from the same cached Open-Meteo + geocoder lookup),
 * for the header's location label, clock and weather display. 404 when there is no position (or
 * it can't be named), so the header keeps its generic label and the device's own clock. */
export async function GET(request: Request) {
  const position = readPosition(new URL(request.url).searchParams, request.headers);
  const [place, weather] = position
    ? await Promise.all([reverseGeocode(position.latitude, position.longitude), getWeather(position.latitude, position.longitude)])
    : [null, null];
  if (!place) return Response.json({ error: 'place_unavailable' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  return Response.json(
    {
      ...place,
      timeZone: weather?.timeZone ?? null,
      weather: weather ? { temperatureC: weather.temperatureC, weatherCode: weather.weatherCode } : null,
    },
    { headers: { 'Cache-Control': 'private, max-age=300' } },
  );
}
