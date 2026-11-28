// Bikram Sambat month names in calendar order (Baishakh = month 1) — a static
// display list, not returned by the backend (calendar_app only exposes a
// lookup by bs_date, see api.ts#getCalendarDay).
export const BS_MONTHS: { en: string; np: string }[] = [
  { en: 'Baishakh', np: 'वैशाख' },
  { en: 'Jestha', np: 'जेठ' },
  { en: 'Ashar', np: 'असार' },
  { en: 'Shrawan', np: 'साउन' },
  { en: 'Bhadra', np: 'भदौ' },
  { en: 'Ashoj', np: 'असोज' },
  { en: 'Kartik', np: 'कात्तिक' },
  { en: 'Mangsir', np: 'मंसिर' },
  { en: 'Poush', np: 'पुस' },
  { en: 'Magh', np: 'माघ' },
  { en: 'Falgun', np: 'फागुन' },
  { en: 'Chaitra', np: 'चैत' },
];
