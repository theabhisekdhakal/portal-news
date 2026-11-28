import 'server-only';
import { adToBs, bsToAd, getPanchang } from 'nepali-calendar-panchang';
import { NEPALI_WEEKDAYS, toDevanagariDigits } from '@/lib/format';
import { parsePanchangElement } from '@/lib/today';
import { KATHMANDU } from '@/lib/weather';
import type { DayPanchangDetail, PhalaSlot } from '@/types/day-panchang';

// Everything here is computed locally (the panchang package + solar maths), so the day page
// never waits on Django or the network for the panchang. Clock values are minutes since
// 00:00 Nepal time and may exceed 1440 (night slots that run past midnight).

const NEPAL_OFFSET_MIN = 5 * 60 + 45;

/** Choghadiya names, in the order they run from sunrise on each weekday (0 = Sunday). */
const DAY_SEQUENCE: string[][] = [
  ['उद्वेग', 'चर', 'लाभ', 'अमृत', 'काल', 'शुभ', 'रोग', 'उद्वेग'], // आइतबार
  ['अमृत', 'काल', 'शुभ', 'रोग', 'उद्वेग', 'चर', 'लाभ', 'अमृत'], // सोमबार
  ['रोग', 'उद्वेग', 'चर', 'लाभ', 'अमृत', 'काल', 'शुभ', 'रोग'], // मंगलबार
  ['लाभ', 'अमृत', 'काल', 'शुभ', 'रोग', 'उद्वेग', 'चर', 'लाभ'], // बुधबार
  ['शुभ', 'रोग', 'उद्वेग', 'चर', 'लाभ', 'अमृत', 'काल', 'शुभ'], // बिहिबार
  ['चर', 'लाभ', 'अमृत', 'काल', 'शुभ', 'रोग', 'उद्वेग', 'चर'], // शुक्रबार
  ['काल', 'शुभ', 'रोग', 'उद्वेग', 'चर', 'लाभ', 'अमृत', 'काल'], // शनिबार
];

/** The 7 names cycle continuously, so the night picks up right after the day's last slot. */
const NIGHT_SEQUENCE: string[][] = DAY_SEQUENCE.map((names) => {
  const cycle = names.slice(0, 7);
  return Array.from({ length: 8 }, (_, i) => cycle[(1 + i) % 7]);
});

/** Sunrise/sunset (NOAA formulas, standard 90.833° zenith incl. refraction) in Nepal-time minutes. */
function sunTimes(year: number, month: number, day: number): { sunrise: number; sunset: number } {
  const rad = Math.PI / 180;
  const dayOfYear = Math.round((Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 0)) / 86_400_000);
  const g = ((2 * Math.PI) / 365) * (dayOfYear - 1 + 0.5);
  const eqTime =
    229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl =
    0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const lat = KATHMANDU.latitude * rad;
  const cosHourAngle = Math.cos(90.833 * rad) / (Math.cos(lat) * Math.cos(decl)) - Math.tan(lat) * Math.tan(decl);
  const hourAngleDeg = Math.acos(Math.min(1, Math.max(-1, cosHourAngle))) / rad;
  const solarNoonUtcMin = 720 - 4 * KATHMANDU.longitude - eqTime;
  return {
    sunrise: solarNoonUtcMin - 4 * hourAngleDeg + NEPAL_OFFSET_MIN,
    sunset: solarNoonUtcMin + 4 * hourAngleDeg + NEPAL_OFFSET_MIN,
  };
}

const parseClock = (hms: string | null): number | null => {
  if (!hms) return null;
  const [h, m, s = 0] = hms.split(':').map(Number);
  return h * 60 + m + s / 60;
};

function slots(names: string[], from: number, to: number): PhalaSlot[] {
  const length = (to - from) / 8;
  return names.map((name, i) => ({ name, start: Math.round(from + i * length), end: Math.round(from + (i + 1) * length) }));
}

/** `YYYY-MM-DD` BS key of the day `offset` days from `ad` (a UTC-midnight Date), or null outside the package's range. */
function bsKeyOffset(ad: Date, offset: number): string | null {
  try {
    const bs = adToBs(new Date(ad.getTime() + offset * 86_400_000));
    return `${bs.year}-${String(bs.month).padStart(2, '0')}-${String(bs.day).padStart(2, '0')}`;
  } catch {
    return null;
  }
}

/** Full panchang for a BS date (`YYYY-MM-DD`), or `null` if it is outside the package's range. */
export function getDayPanchang(bsDate: string): DayPanchangDetail | null {
  const [by, bm, bd] = bsDate.split('-').map(Number);
  try {
    const ad = bsToAd(by, bm, bd);
    const iso = `${ad.getUTCFullYear()}-${String(ad.getUTCMonth() + 1).padStart(2, '0')}-${String(ad.getUTCDate()).padStart(2, '0')}`;
    const p = getPanchang(iso);
    const weekday = new Date(`${iso}T00:00:00Z`).getUTCDay();
    const { sunset } = sunTimes(ad.getUTCFullYear(), ad.getUTCMonth() + 1, ad.getUTCDate());
    // Sunrise comes from the package so the panchang and the phala table agree with each other.
    const sunrise = parseClock(p.sunrise_npt) ?? sunTimes(ad.getUTCFullYear(), ad.getUTCMonth() + 1, ad.getUTCDate()).sunrise;
    const nextSunrise = sunrise + 1440;

    const bs = adToBs(ad);
    const tithi = parsePanchangElement(p.tithi);
    const shukla = !p.paksha.includes('कृष्ण');
    return {
      isoDate: iso,
      weekday,
      bsLabel: `${toDevanagariDigits(bs.day)} ${bs.monthNameNp} ${toDevanagariDigits(bs.year)}, ${NEPALI_WEEKDAYS[weekday]}`,
      prevBs: bsKeyOffset(ad, -1),
      nextBs: bsKeyOffset(ad, 1),
      paksha: shukla ? 'शुक्ल' : 'कृष्ण',
      tithi: { ...tithi, endsAtMin: parseClock(tithi.endsAt) },
      nakshatra: withMinutes(parsePanchangElement(p.nakshatra)),
      yoga: withMinutes(parsePanchangElement(p.yoga)),
      karana: withMinutes(parsePanchangElement(p.karana)),
      moon: tithi.name === 'पूर्णिमा' ? 'पूर्णिमा' : tithi.name === 'औंसी' || tithi.name === 'अमावस्या' ? 'औंसी' : null,
      sunrise: Math.round(sunrise),
      sunset: Math.round(sunset),
      daylightMin: Math.round(sunset - sunrise),
      dayPhala: slots(DAY_SEQUENCE[weekday], sunrise, sunset),
      nightPhala: slots(NIGHT_SEQUENCE[weekday], sunset, nextSunrise),
      events: p.events,
      isHoliday: p.is_holiday,
    };
  } catch {
    return null;
  }
}

function withMinutes<T extends { endsAt: string | null }>(element: T) {
  return { ...element, endsAtMin: parseClock(element.endsAt) };
}
