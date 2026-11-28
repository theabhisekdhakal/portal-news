// calendar_app's CalendarDay.event is a single free-text field, always Nepali
// (see api.ts#getCalendarDay); the backend has no `event_en` counterpart, and
// the `nepali-calendar-panchang` package (day-panchang.ts, day-events.ts,
// upcoming-events.ts) is Nepali-only too. This is the English-name lookup for
// every event string either source can produce, used only in English mode —
// keys are exactly what the panchang package emits (verified against its own
// data, not guessed), so English mode never silently drops a festival.
// An event text with no entry here (should not happen for panchang-sourced
// events; may happen for a free-text Django `event` typed by an editor) still
// marks the day as a holiday (color/border), just without a text label,
// rather than falling back to Nepali text.
export const FESTIVAL_LABELS_EN: Record<string, string> = {
  'अन्तर्राष्ट्रिय अहिंसा दिवस': 'International Day of Non-Violence',
  'अन्तर्राष्ट्रिय नयाँ वर्ष': 'International New Year',
  'अन्तर्राष्ट्रिय नारी दिवस': "International Women's Day",
  'अन्तर्राष्ट्रिय युवा दिवस': 'International Youth Day',
  'अन्तर्राष्ट्रिय श्रमिक दिवस': 'International Labor Day',
  'अषाढ संक्रान्ति': 'Ashadh Sankranti',
  'ऋषि पञ्चमी': 'Rishi Panchami',
  'काग तिहार / धनतेरस': 'Kag Tihar / Dhanteras',
  'कामिका एकादशी': 'Kamika Ekadashi',
  'कार्तिक पूर्णिमा': 'Kartik Purnima',
  'कृष्ण जन्माष्टमी': 'Krishna Janmashtami',
  'कोजाग्रत पूर्णिमा': 'Kojagrat Purnima',
  'क्रिसमस': 'Christmas',
  'गणेश चतुर्थी': 'Ganesh Chaturthi',
  'गुरु पूर्णिमा / व्यास पूजा': 'Guru Purnima / Vyas Puja',
  'गोवर्धन पूजा / म्ह पूजा': 'Govardhan Puja / Mha Puja',
  'घटस्थापना (दशैं आरम्भ)': 'Ghatasthapana (Dashain begins)',
  'चैते दशैं': 'Chaite Dashain',
  'छठ पर्व': 'Chhath Parva',
  'जनै पूर्णिमा / रक्षाबन्धन': 'Janai Purnima / Raksha Bandhan',
  'नयाँ वर्ष': 'Nepali New Year',
  'नरक चतुर्दशी / कुकुर तिहार': 'Narak Chaturdashi / Kukur Tihar',
  'नाग पञ्चमी': 'Nag Panchami',
  'पद्मा एकादशी': 'Padma Ekadashi',
  'पवित्रा एकादशी': 'Pavitra Ekadashi',
  'पापाङ्कुशा एकादशी': 'Papankusha Ekadashi',
  'पृथ्वी जयन्ती / राष्ट्रिय एकता दिवस': 'Prithvi Jayanti / National Unity Day',
  'पौष पूर्णिमा': 'Poush Purnima',
  'पौष संक्रान्ति': 'Poush Sankranti',
  'प्रजातन्त्र दिवस': 'Democracy Day',
  'फूलपाती': 'Fulpati',
  'बुद्ध जयन्ती': 'Buddha Jayanti',
  'बेल पूजा': 'Bel Puja',
  'भाइटीका / किजा पूजा': 'Bhai Tika / Kija Puja',
  'भाद्र संक्रान्ति': 'Bhadra Sankranti',
  'भ्यालेन्टाइन दिवस': "Valentine's Day",
  'मण्डेला दिवस': 'Mandela Day',
  'महाअष्टमी': 'Maha Ashtami',
  'महानवमी': 'Maha Navami',
  'महाशिवरात्री': 'Maha Shivaratri',
  'माघी पूर्णिमा': 'Maghi Purnima',
  'माघे संक्रान्ति': 'Maghe Sankranti',
  'मानव अधिकार दिवस': 'Human Rights Day',
  'मार्ग शीर्ष संक्रान्ति': 'Mangsir Sankranti',
  'योमरी पुन्हि': 'Yomari Punhi',
  'रमा एकादशी': 'Rama Ekadashi',
  'राधाष्टमी': 'Radha Ashtami',
  'राम नवमी': 'Ram Navami',
  'लक्ष्मी पूजा / दीपावली': 'Laxmi Puja / Deepawali',
  'विजया दशमी': 'Vijaya Dashami',
  'विश्व पृथ्वी दिवस': 'World Earth Day',
  'विश्व मित्रता दिवस': 'World Friendship Day',
  'विश्व वातावरण दिवस': 'World Environment Day',
  'विश्व शान्ति दिवस': 'World Peace Day',
  'श्रीपञ्चमी / सरस्वती पूजा': 'Shree Panchami / Saraswati Puja',
  'साउने संक्रान्ति': 'Shrawan Sankranti',
  'हरितालिका तीज': 'Haritalika Teej',
  'हरिबोधिनी एकादशी': 'Haribodhini Ekadashi',
  'हरिशयनी एकादशी': 'Harishayani Ekadashi',
  'होली / फागु पूर्णिमा': 'Holi / Fagu Purnima',

  // Kept for Django `event` rows written before it started matching the
  // panchang package's combined names above (e.g. "तिहार" vs "काग तिहार /
  // धनतेरस") — an editor may still type the short form.
  'दशैं': 'Dashain',
  'तिहार': 'Tihar',
  'लक्ष्मी पूजा': 'Laxmi Puja',
  'भाइटीका': 'Bhai Tika',
  'होली': 'Holi',
  'फागु पूर्णिमा': 'Holi',
  'माघे सङ्क्रान्ति': 'Maghe Sankranti',
  'तीज': 'Teej',
  'लोकतन्त्र दिवस': 'Democracy Day',
  'गणतन्त्र दिवस': 'Republic Day',
  'संविधान दिवस': 'Constitution Day',
  'मजदुर दिवस': 'Labor Day',
  'जनै पूर्णिमा': 'Janai Purnima',
  'गाईजात्रा': 'Gai Jatra',
  'इन्द्रजात्रा': 'Indra Jatra',
};

export function festivalLabelEn(eventNp: string): string | null {
  return FESTIVAL_LABELS_EN[eventNp.trim()] ?? null;
}
