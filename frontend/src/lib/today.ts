import 'server-only';
import { adToBs, getPanchang } from 'nepali-calendar-panchang';
import {
  formatEnglishClock,
  formatNepaliClock,
  NEPALI_WEEKDAYS,
  toDevanagariDigits,
  toClockInZone,
  toNepalClock,
  weatherCodeEn,
  weatherCodeNp,
} from '@/lib/format';
import { reverseGeocode } from '@/lib/geocode';
import { getWeather, KATHMANDU } from '@/lib/weather';
import type { PanchangElement, TodayLocation, TodayResponse, TodayWeather } from '@/types/today';

// Uses node:fs to read the package's compressed year files, so anything importing
// this must run on the Node.js runtime (route handlers / Server Components — the default).

/**
 * Nepal Sambat month stem → the lunar (amanta) month's BS name.
 *
 * The package's own `paksha` field ("असोज शुक्ल पक्ष") is named after the *solar* BS
 * month, so it is a month off for the first ~2 weeks of Asoj (on 2026-09-26 it says
 * असोज; the lunar month is भदौ). The Nepal Sambat month in `nepal_sambat` is the true
 * lunar month, so the lunar month is read from that instead.
 */
const LUNAR_MONTH_NP: Record<string, string> = {
  बछला: 'बैशाख',
  तछला: 'जेठ',
  दिल्ला: 'असार',
  गुला: 'साउन',
  यंला: 'भदौ',
  कौला: 'असोज',
  कछला: 'कात्तिक',
  थिंला: 'मंसिर',
  पोहेला: 'पौष',
  सिल्ला: 'माघ',
  चिल्ला: 'फागुन',
  चौला: 'चैत',
};

const pad2 = (n: number | string) => String(n).padStart(2, '0');

/** Parses the package's "पूर्णिमा upto 22:34:1, उपरान्त: प्रतिपदा" strings. */
export function parsePanchangElement(raw: string): PanchangElement {
  const [current, after] = raw.split(', उपरान्त:');
  const [name, until] = current.split(' upto ');
  const endsAt = until ? until.split(':').map(pad2).join(':') : null;
  const next = after?.split(' upto ')[0].trim() || null;
  return { name: name.trim(), endsAt, next };
}

/** Vishti karana is the Bhadra karana; patros print it as "विष्टि/भद्रा". */
const karanaLabel = (name: string) => (name === 'विष्टि' ? 'विष्टि/भद्रा' : name);

export function buildToday(now: Date, weather: TodayWeather | null, location: TodayLocation = KATHMANDU): TodayResponse {
  const epochMs = now.getTime();
  const clock = toNepalClock(epochMs);
  // The reader's own wall clock (their place's timezone); the BS date and panchang stay Nepal's.
  const localTime = location.timeZone ? toClockInZone(epochMs, location.timeZone) : clock;
  const isoDate = `${clock.year}-${pad2(clock.month)}-${pad2(clock.day)}`;

  // Both lookups get the Nepal civil date, never the raw instant: the package's
  // getPanchang(Date) converts to UTC+5:45 itself, but adToBs(Date) does not (it is
  // wrong for 00:00–05:45 NPT on a server outside Nepal), so it gets a UTC-midnight
  // Date for the Nepal date, which is unambiguous.
  const bs = adToBs(new Date(Date.UTC(clock.year, clock.month - 1, clock.day)));
  const p = getPanchang(isoDate);

  const [nsYear, nsMonthWord] = p.nepal_sambat.split(' ');
  const nsMonth = nsMonthWord.replace(/(थ्व|गा)$/, '');
  const paksha = p.paksha.includes('कृष्ण') ? 'कृष्ण' : 'शुक्ल';
  const tithi = parsePanchangElement(p.tithi);
  const yoga = parsePanchangElement(p.yoga);
  const karana = parsePanchangElement(p.karana);
  const nakshatra = parsePanchangElement(p.nakshatra);
  const lunarMonthNp = LUNAR_MONTH_NP[nsMonth] ?? '';

  const weatherText = weather ? `${toDevanagariDigits(Math.round(weather.temperatureC))}°C, ${weatherCodeNp(weather.weatherCode)}` : null;
  const weatherTextEn = weather ? `${Math.round(weather.temperatureC)}°C, ${weatherCodeEn(weather.weatherCode)}` : null;
  const civilDate = new Date(Date.UTC(clock.year, clock.month - 1, clock.day));
  const adDate = civilDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  // English mode shows only the AD date, so it is the reader's local date, not Nepal's.
  const localCivilDate = new Date(Date.UTC(localTime.year, localTime.month - 1, localTime.day));
  const adDateLong = localCivilDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

  return {
    timeZone: 'Asia/Kathmandu',
    utcOffset: '+05:45',
    generatedAt: now.toISOString(),
    epochMs,
    nepalTime: clock,
    localTime,
    bs: { year: bs.year, month: bs.month, day: bs.day, monthNameNp: bs.monthNameNp, weekdayNp: NEPALI_WEEKDAYS[clock.weekday] },
    ad: { iso: isoDate, year: clock.year, month: clock.month, day: clock.day },
    nepalSambat: { year: Number(nsYear), month: nsMonth, raw: p.nepal_sambat },
    lunar: { monthNp: lunarMonthNp, paksha, tithi },
    panchang: {
      yoga,
      karana,
      nakshatra,
      sunrise: p.sunrise_npt,
      events: p.events,
      isHoliday: p.is_holiday,
    },
    weather,
    location,
    formatted: {
      bsDate: `${toDevanagariDigits(bs.day)} ${bs.monthNameNp} ${toDevanagariDigits(bs.year)}, ${NEPALI_WEEKDAYS[clock.weekday]}`,
      adDate,
      // "1146 यंलाथ्व पुन्हि - 15" → "नेपाल संवत् ११४६ यंलाथ्व पुन्हि" (the trailing "- 15" is the lunar day number)
      nepalSambat: `नेपाल संवत् ${toDevanagariDigits(p.nepal_sambat.replace(/\s+-\s+\d+$/, ''))}`,
      lunar: `${lunarMonthNp} ${paksha} ${tithi.name}`,
      panchang: `${yoga.name} · ${karanaLabel(karana.name)} · ${nakshatra.name}`,
      time: formatNepaliClock(localTime),
      weather: weatherText,
      weatherLine: weatherText ? `${weatherText} | ${location.name}` : location.name,
    },
    formattedEn: {
      date: adDateLong,
      time: formatEnglishClock(localTime),
      weather: weatherTextEn,
      weatherLine: weatherTextEn ? `${weatherTextEn} | ${location.nameEn}` : location.nameEn,
    },
  };
}

/**
 * The "today" payload. Without `position` the weather/place are Kathmandu's; with the
 * reader's coordinates they are theirs. Only weather and the place name depend on where the
 * reader is — the date and panchang are Nepal-wide (Kathmandu-based), so they never change.
 */
export async function getTodaySummary(
  now: Date = new Date(),
  position?: { latitude: number; longitude: number },
): Promise<TodayResponse> {
  if (!position) return buildToday(now, await getWeather(KATHMANDU.latitude, KATHMANDU.longitude));

  const [weather, place] = await Promise.all([
    getWeather(position.latitude, position.longitude),
    reverseGeocode(position.latitude, position.longitude),
  ]);
  return buildToday(now, weather, {
    name: place?.name ?? 'तपाईंको स्थान',
    nameEn: place?.nameEn ?? 'Your location',
    ...position,
    timeZone: weather?.timeZone ?? null,
  });
}
