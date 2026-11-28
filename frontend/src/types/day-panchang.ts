/**
 * Payload of `getDayPanchang()` (src/lib/day-panchang.ts) — the full panchang for one day,
 * shown on /calendar/[bsDate]. Frontend-only; not a backend serializer. Times are minutes
 * since 00:00 Nepal time and can exceed 1440 (Nepali-patro extended hours after midnight).
 */
import type { PanchangElement } from './today';

export type TimedElement = PanchangElement & { endsAtMin: number | null };

/** One choghadiya slot (दिन फल / रात्रि फल): its name (शुभ, रोग, …) and when it runs. */
export interface PhalaSlot {
  name: string;
  start: number;
  end: number;
}

export interface DayPanchangDetail {
  isoDate: string;
  weekday: number; // 0 = Sunday … 6 = Saturday
  /** Long Nepali date, e.g. "१० असोज २०८३, शनिबार". */
  bsLabel: string;
  /** BS keys (`YYYY-MM-DD`) of the neighbouring days; null at the edge of the supported range. */
  prevBs: string | null;
  nextBs: string | null;
  paksha: 'शुक्ल' | 'कृष्ण';
  tithi: TimedElement;
  nakshatra: TimedElement;
  yoga: TimedElement;
  karana: TimedElement;
  /** Set on the full-moon / new-moon day. */
  moon: 'पूर्णिमा' | 'औंसी' | null;
  sunrise: number;
  sunset: number;
  daylightMin: number;
  dayPhala: PhalaSlot[];
  nightPhala: PhalaSlot[];
  events: string[];
  isHoliday: boolean;
}
