/**
 * Response of `GET /web-api/today` (src/app/web-api/today/route.ts) — the "today"
 * widget's payload: raw values plus pre-formatted Nepali strings. Frontend-only;
 * unlike features/*, this does not mirror a backend serializer.
 */

export interface NepalClock {
  year: number;
  month: number; // 1–12
  day: number;
  hour: number; // 0–23
  minute: number;
  second: number;
  weekday: number; // 0 = Sunday … 6 = Saturday
}

/** One panchang element (tithi, yoga, …) as listed for the day. `name` is the
 * one in force at sunrise; `endsAt` is when it ends (Nepali-patro extended
 * hours: 24+ means the early hours of the next morning). */export interface PanchangElement {
  name: string;
  endsAt: string | null;
  next: string | null;
}

export interface TodayWeather {
  temperatureC: number;
  weatherCode: number;
  observedAt: string;
  /** IANA timezone of the place the weather is for, e.g. "Asia/Tokyo". */
  timeZone: string;
}

/** Where the weather line is for: Kathmandu by default, or the reader's own position. */
export interface TodayLocation {
  name: string;
  nameEn: string;
  latitude: number;
  longitude: number;
  /** IANA timezone of the place (drives the widget's clock); null when it couldn't be determined. */
  timeZone: string | null;
}

export interface TodayResponse {
  timeZone: 'Asia/Kathmandu';
  utcOffset: '+05:45';
  generatedAt: string; // ISO-8601 UTC
  epochMs: number;
  nepalTime: NepalClock;
  /** The wall clock at `location` (the reader's place) — equals `nepalTime` when they are in Nepal.
   * Only the clock and the English-mode date use it; the BS date and panchang are Nepal's. */
  localTime: NepalClock;
  bs: { year: number; month: number; day: number; monthNameNp: string; weekdayNp: string };
  ad: { iso: string; year: number; month: number; day: number };
  nepalSambat: { year: number; month: string; raw: string };
  lunar: { monthNp: string; paksha: 'शुक्ल' | 'कृष्ण'; tithi: PanchangElement };
  panchang: {
    yoga: PanchangElement;
    karana: PanchangElement;
    nakshatra: PanchangElement;
    sunrise: string;
    events: string[];
    isHoliday: boolean;
  };
  weather: TodayWeather | null;
  location: TodayLocation;
  formatted: {
    bsDate: string;
    adDate: string;
    nepalSambat: string;
    lunar: string;
    panchang: string;
    time: string;
    weather: string | null;
    weatherLine: string;
  };
  /** English-mode counterpart of `formatted` — the BS date, Nepal Sambat and panchang have no
   * English form, so English mode shows only the AD date and the weather. */
  formattedEn: {
    date: string;
    time: string;
    weather: string | null;
    weatherLine: string;
  };
}
