// Mirrors backend/calendar_app/serializers.py

export interface CalendarDay {
  id: number;
  bs_date: string; // e.g. "2082-05-18"
  ad_date: string; // Gregorian, ISO date
  tithi: string;
  event: string;
  is_holiday: boolean;
}

export type RashifalSign =
  | 'mesh'
  | 'brish'
  | 'mithun'
  | 'karkat'
  | 'simha'
  | 'kanya'
  | 'tula'
  | 'brischik'
  | 'dhanu'
  | 'makar'
  | 'kumbha'
  | 'meen';

export type RashifalPeriod = 'daily' | 'weekly' | 'monthly';

/** Where `prediction_en` came from: a live horoscope API, or the backend's own
 * template generator (which also writes every `prediction_np`). */
export type RashifalSource = 'freehoroscopeapi' | 'api_ninjas' | 'generator';

export interface Rashifal {
  id: number;
  sign: RashifalSign;
  period: RashifalPeriod;
  /** The Nepal-local day the reading is for — a weekly/monthly reading is
   * stored once per day too. */
  date: string;
  prediction_np: string;
  prediction_en: string;
  source: RashifalSource;
}
