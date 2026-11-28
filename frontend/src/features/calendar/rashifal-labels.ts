import type { RashifalPeriod, RashifalSign } from './types';

// Fixed display order for the 12 signs — used anywhere all signs are listed
// (rashifal index, footer) since RashifalSign's members aren't iterable at runtime.
export const SIGNS: RashifalSign[] = [
  'mesh',
  'brish',
  'mithun',
  'karkat',
  'simha',
  'kanya',
  'tula',
  'brischik',
  'dhanu',
  'makar',
  'kumbha',
  'meen',
];

// calendar_app's Period choices are daily/weekly/monthly only — no yearly —
// see backend/calendar_app/models.py.
export const PERIODS: RashifalPeriod[] = ['daily', 'weekly', 'monthly'];

export const PERIOD_LABELS: Record<RashifalPeriod, { en: string; np: string }> = {
  daily: { en: 'Daily', np: 'दैनिक' },
  weekly: { en: 'Weekly', np: 'साप्ताहिक' },
  monthly: { en: 'Monthly', np: 'मासिक' },
};

export const SIGN_LABELS_EN: Record<RashifalSign, string> = {
  mesh: 'Aries',
  brish: 'Taurus',
  mithun: 'Gemini',
  karkat: 'Cancer',
  simha: 'Leo',
  kanya: 'Virgo',
  tula: 'Libra',
  brischik: 'Scorpio',
  dhanu: 'Sagittarius',
  makar: 'Capricorn',
  kumbha: 'Aquarius',
  meen: 'Pisces',
};

export const SIGN_LABELS_NP: Record<RashifalSign, string> = {
  mesh: 'मेष',
  brish: 'वृष',
  mithun: 'मिथुन',
  karkat: 'कर्कट',
  simha: 'सिंह',
  kanya: 'कन्या',
  tula: 'तुला',
  brischik: 'वृश्चिक',
  dhanu: 'धनु',
  makar: 'मकर',
  kumbha: 'कुम्भ',
  meen: 'मीन',
};

/** Standard astrological glyphs — a lightweight per-sign "logo" that needs no
 * image asset. */
export const SIGN_SYMBOLS: Record<RashifalSign, string> = {
  mesh: '♈',
  brish: '♉',
  mithun: '♊',
  karkat: '♋',
  simha: '♌',
  kanya: '♍',
  tula: '♎',
  brischik: '♏',
  dhanu: '♐',
  makar: '♑',
  kumbha: '♒',
  meen: '♓',
};
