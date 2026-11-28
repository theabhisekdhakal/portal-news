/**
 * The API returns raw ISO timestamps and bilingual field pairs on purpose —
 * see backend claude.md §3.5 ("return raw data, never presentation"). All
 * formatting decisions belong here, in the client, not the API.
 */

import NepaliDate, { NepalTimezoneDate } from 'nepali-datetime';
import type { NepalClock } from '@/types/today';
import type { AuthorSummary, NewsStatus, ScopeLevel } from '@/features/news/types';
import type { ReporterLevel, RoleName } from '@/features/accounts/types';
import { SITE_NAME, SITE_NAME_NP } from './config';

const DIVISIONS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 60 * 60 * 24 * 365],
  ['month', 60 * 60 * 24 * 30],
  ['week', 60 * 60 * 24 * 7],
  ['day', 60 * 60 * 24],
  ['hour', 60 * 60],
  ['minute', 60],
];

export type Lang = 'en' | 'np';
export type Theme = 'light' | 'dark';
export type TimeFormat = '12' | '24';

const relativeTimeFormatters: Record<Lang, Intl.RelativeTimeFormat> = {
  en: new Intl.RelativeTimeFormat('en', { numeric: 'auto' }),
  np: new Intl.RelativeTimeFormat('ne', { numeric: 'auto' }),
};

export function formatRelativeTime(iso: string | null, lang: Lang = 'en'): string {
  if (!iso) return '';
  const relativeTimeFormatter = relativeTimeFormatters[lang];
  const diffSeconds = Math.round((new Date(iso).getTime() - Date.now()) / 1000);
  for (const [unit, secondsInUnit] of DIVISIONS) {
    if (Math.abs(diffSeconds) >= secondsInUnit) {
      return relativeTimeFormatter.format(Math.round(diffSeconds / secondsInUnit), unit);
    }
  }
  return relativeTimeFormatter.format(diffSeconds, 'second');
}

export function pickBilingual(en: string, np: string | undefined, lang: Lang = 'en'): string {
  if (lang === 'np' && np) return np;
  return en;
}

// The superadmin edits the site name (Company details). It's one value for the
// whole site, so it lives here rather than being threaded through every caller:
// on the server `getBranding()` (features/feedback/branding.ts) sets it from
// Django; in the browser `<BrandingInit>` sets it from the root layout before
// any other client component renders. Until then the bundled name stands in.
let siteNames = { en: SITE_NAME, np: SITE_NAME_NP };

/** Called only by getBranding() / BrandingInit — see above. */
export function setSiteNames(en: string, np: string) {
  siteNames = { en: en.trim() || SITE_NAME, np: np.trim() };
}

/** The site's name in the reader's language — the superadmin-set name
 * ("Nepali Awaz" / "नेपाली आवाज" by default); a blank Nepali name falls back to the English one. */
export function siteName(lang: Lang = 'en'): string {
  return pickBilingual(siteNames.en, siteNames.np, lang);
}

/** The byline name — the one rule every card, the article page, the SEO
 * metadata and the newsroom dashboards share:
 * - a superadmin's story is credited to the site (the desk), never to the
 *   admin account's own name ("Super Admin");
 * - a reporter's story to the reporter, in the edition's language
 *   (`full_name_np` on /np, falling back to `full_name`);
 * - an author with no name at all also falls back to the site. */
export function authorDisplayName(author: AuthorSummary, lang: Lang = 'en'): string {
  if (author.is_superadmin) return siteName(lang);
  return pickBilingual(author.full_name, author.full_name_np, lang) || siteName(lang);
}

/** Absolute publish date and time in Nepal time, e.g. "3 October 2026, 2:45 PM"
 * (Nepali digits and month names in the np edition). */
export function formatPublishedDateTime(iso: string | null, lang: Lang = 'en'): string {
  if (!iso) return '';
  return new Date(iso).toLocaleString(lang === 'np' ? 'ne-NP' : 'en-GB', {
    timeZone: 'Asia/Kathmandu',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

/** Compact publish date and time in Nepal time, e.g. "5 Oct 2026, 4:45 pm". */
export function formatShortDateTime(iso: string | null, lang: Lang = 'en'): string {
  if (!iso) return '';
  return new Date(iso).toLocaleString(lang === 'np' ? 'ne-NP' : 'en-GB', {
    timeZone: 'Asia/Kathmandu',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

interface NamedPlace {
  name: string;
  name_np: string;
}

/** A resolved ward (features/locations/api.ts#getWardLocation) as one line —
 * "Ward 5, Kathmandu, Kathmandu District" / "वडा ५, काठमाडौं, काठमाडौं जिल्ला". */
export function formatWardLocation(
  location: { ward: { ward_number: number }; municipality: NamedPlace; district: NamedPlace },
  lang: Lang = 'en',
): string {
  const municipality = pickBilingual(location.municipality.name, location.municipality.name_np, lang);
  const district = pickBilingual(location.district.name, location.district.name_np, lang);
  return lang === 'np'
    ? `वडा ${toDevanagariDigits(location.ward.ward_number)}, ${municipality}, ${district} जिल्ला`
    : `Ward ${location.ward.ward_number}, ${municipality}, ${district} District`;
}

export const REPORTER_LEVEL_LABELS: Record<ReporterLevel, string> = {
  ward: 'Ward',
  district: 'District',
  national: 'National',
  international: 'International',
};

const REPORTER_LEVEL_LABELS_NP: Record<ReporterLevel, string> = {
  ward: 'वडा',
  district: 'जिल्ला',
  national: 'राष्ट्रिय',
  international: 'अन्तर्राष्ट्रिय',
};

/** "Ward reporter" / "District reporter" / … — a missing profile reads as a
 * ward reporter, the backend's default level. */
export function reporterLevelLabel(level: ReporterLevel | undefined, lang: Lang = 'en'): string {
  return lang === 'np'
    ? `${REPORTER_LEVEL_LABELS_NP[level ?? 'ward']} रिपोर्टर`
    : `${REPORTER_LEVEL_LABELS[level ?? 'ward']} reporter`;
}

type TeamMemberFields = { designation: string; level: ReporterLevel | ''; is_editor_in_chief: boolean };

/** A team member's title: the superadmin-set designation, else
 * "Editor-in-Chief" for the top of the chart, else their level ("District
 * reporter"). Designation has no `_np` twin in Django. */
export function teamMemberRole(member: TeamMemberFields, lang: Lang = 'en'): string {
  const designation = member.designation.trim();
  if (designation) return designation;
  if (member.is_editor_in_chief) return pickBilingual('Editor-in-Chief', 'प्रधान सम्पादक', lang);
  return reporterLevelLabel(member.level || undefined, lang);
}

/** The bio split into paragraphs (blank lines or line breaks in the textarea). */
export function bioParagraphs(bio: string): string[] {
  return bio.split(/\n+/).map((line) => line.trim()).filter(Boolean);
}

/** The one line on a team card: the bio's first sentence, else a stock line
 * naming their level ("District reporter at Nepali Awaz"). */
export function teamMemberSummary(member: TeamMemberFields & { bio: string }, lang: Lang = 'en'): string {
  const first = bioParagraphs(member.bio)[0];
  if (first) return first.match(/^.+?[.!?।](?=\s|$)/)?.[0] ?? first;
  const label = member.is_editor_in_chief ? teamMemberRole(member, lang) : reporterLevelLabel(member.level || undefined, lang);
  return lang === 'np' ? `${siteName(lang)} मा ${label}` : `${label} at ${siteName(lang)}`;
}

/** The one place an article status gets its words — StatusBadge, the editor's
 * Status select, the district dashboard's breakdown and the review page all
 * read it, so a status is called the same thing everywhere. */
const NEWS_STATUS_LABELS: Record<NewsStatus, { en: string; np: string }> = {
  draft: { en: 'Draft', np: 'मस्यौदा' },
  pending_review: { en: 'Pending review', np: 'समीक्षाको पर्खाइमा' },
  published: { en: 'Published', np: 'प्रकाशित' },
  rejected: { en: 'Rejected', np: 'अस्वीकृत' },
  archived: { en: 'Archived', np: 'संग्रहित' },
};

export function newsStatusLabel(status: NewsStatus, lang: Lang = 'en'): string {
  return pickBilingual(NEWS_STATUS_LABELS[status].en, NEWS_STATUS_LABELS[status].np, lang);
}

/** Same idea for a story's scope (ScopeBadge, the editor's Scope select, the
 * district dashboard). `international` reads "World", as on the public site. */
const SCOPE_LABELS: Record<ScopeLevel, { en: string; np: string }> = {
  ward: { en: 'Ward', np: 'वडा' },
  district: { en: 'District', np: 'जिल्ला' },
  province: { en: 'Province', np: 'प्रदेश' },
  national: { en: 'National', np: 'राष्ट्रिय' },
  international: { en: 'World', np: 'विश्व' },
};

export function scopeLabel(scope: ScopeLevel, lang: Lang = 'en'): string {
  return pickBilingual(SCOPE_LABELS[scope].en, SCOPE_LABELS[scope].np, lang);
}

const ROLE_LABELS: Record<RoleName, string> = {
  superadmin: 'Superadmin',
  reporter: 'Reporter',
  reader: 'Reader',
};

/** An account's role for display — a reporter shows their level
 * ("District reporter", "National reporter", …), other roles their name. */
export function roleLabel(role: RoleName, level: ReporterLevel | undefined): string {
  return role === 'reporter' ? reporterLevelLabel(level) : ROLE_LABELS[role] ?? role;
}

/** The area a reporter of `level` covers, for the dashboard header —
 * the ward line, just its district, or the whole edition. */
export function reporterCoverage(
  level: ReporterLevel | undefined,
  location: { ward: { ward_number: number }; municipality: NamedPlace; district: NamedPlace } | null,
  lang: Lang = 'en',
): string {
  const t = (en: string, np: string) => pickBilingual(en, np, lang);
  switch (level ?? 'ward') {
    case 'ward':
      return location ? formatWardLocation(location, lang) : t('No ward assigned', 'वडा तोकिएको छैन');
    case 'district': {
      if (!location) return t('No district assigned', 'जिल्ला तोकिएको छैन');
      const district = pickBilingual(location.district.name, location.district.name_np, lang);
      return t(`${district} District`, `${district} जिल्ला`);
    }
    case 'national':
      return t('All of Nepal', 'सम्पूर्ण नेपाल');
    case 'international':
      return t('International stories', 'अन्तर्राष्ट्रिय समाचार');
  }
}

/** Splits an article body into paragraphs on blank lines, so a reporter's
 * blank-line breaks (the NewsForm body field asks for one between
 * paragraphs) render as separate `<p>` elements with real spacing between
 * them, instead of one unbroken block of text. Bodies submitted from a
 * browser textarea arrive with `\r\n` line endings, so blank lines are
 * matched with optional whitespace between the newlines. */
export function splitParagraphs(body: string): string[] {
  return body
    .split(/\r?\n\s*\r?\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

/** Plain-text summary for meta descriptions: whitespace collapsed, cut at a
 * word boundary — the same rule as the API's `excerpt` (backend
 * news/serializers.py `_excerpt`), which the full-article response lacks. */
export function plainExcerpt(text: string, length = 160): string {
  const flat = text.split(/\s+/).filter(Boolean).join(' ');
  if (flat.length <= length) return flat;
  const cut = flat.slice(0, length);
  const space = cut.lastIndexOf(' ');
  return (space > 0 ? cut.slice(0, space) : cut) + '…';
}

/** `duration` from media_content is stored as whole seconds. */
export function formatDuration(seconds: number | null): string {
  if (seconds === null) return 'Live';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  const parts = hrs > 0 ? [hrs, mins, secs] : [mins, secs];
  return parts.map((part, i) => (i === 0 ? String(part) : String(part).padStart(2, '0'))).join(':');
}

// --- Bikram Sambat (BS) calendar — hamropatro-style dual AD/BS date display ---
// The backend's `calendar_app` only exposes a lookup by BS date
// (`GET /calendar/{bs_date}/`, see features/calendar/api.ts#getCalendarDay); it has no
// "today in BS" endpoint. AD<->BS conversion is a pure calendar-math concern (not
// something Django needs to own), so it's done here with the `nepali-datetime` package.

/** "Today" as a NepaliDate, computed from Nepal's actual timezone (UTC+05:45) —
 * not the server's local time, which may be running anywhere. */
export function getTodayBs(): NepaliDate {
  return new NepaliDate(new NepalTimezoneDate());
}

/** The `bs_date` path param `getCalendarDay()` expects, e.g. "2083-05-23". */
export function bsDateKey(date: NepaliDate): string {
  return date.format('YYYY-MM-DD');
}

/** Long-form BS date, always Nepali script (hamropatro-style — the BS side of
 * the calendar reads in Nepali regardless of the site's EN/NP toggle, same as
 * an AD date always reads in English) — e.g. "भाद्र २४, २०८३". */
export function formatBsDate(date: NepaliDate, lang: Lang = 'np'): string {
  return lang === 'np' ? date.formatNepali('MMMM D, YYYY') : date.format('MMMM D, YYYY');
}

/** An AD `YYYY-MM-DD` date (e.g. a note's `date`) as a NepaliDate, or null if it
 * is malformed or outside the BS range the package supports. */
export function bsFromIsoDate(iso: string): NepaliDate | null {
  const [year, month, day] = iso.split('-').map(Number);
  try {
    return NepaliDate.fromEnglishDate(year, month - 1, day);
  } catch {
    return null;
  }
}

/** A calendar-pinned date in the reader's language: the BS date in Nepali, the
 * AD date in English (same split as the calendar day page). */
export function formatPinnedDate(iso: string, lang: Lang = 'en'): string {
  if (lang === 'np') {
    const bs = bsFromIsoDate(iso);
    if (bs) return formatBsDate(bs, 'np');
  }
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

// --- Nepal wall-clock + Devanagari — the "today" widget (components/calendar/TodayWidget.tsx) ---
// Nepal has no DST, so a fixed UTC+05:45 offset is exact. Everything here works from
// epoch milliseconds and never touches the host's local timezone.

const NEPAL_UTC_OFFSET_MS = (5 * 60 + 45) * 60_000;
const DEVANAGARI_DIGITS = '०१२३४५६७८९';

/** Indexed by JS `getDay()` (0 = Sunday). */
export const NEPALI_WEEKDAYS = ['आइतबार', 'सोमबार', 'मंगलबार', 'बुधबार', 'बिहिबार', 'शुक्रबार', 'शनिबार'] as const;

export function toDevanagariDigits(value: string | number): string {
  return String(value).replace(/\d/g, (digit) => DEVANAGARI_DIGITS[Number(digit)]);
}

export function toNepalClock(epochMs: number): NepalClock {
  const shifted = new Date(epochMs + NEPAL_UTC_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    second: shifted.getUTCSeconds(),
    weekday: shifted.getUTCDay(),
  };
}

/** Nepal's civil date as `YYYY-MM-DD` — the "today" every date-keyed API
 * call (rashifal, panchang) must use, since the server's own clock may be in
 * any timezone and Nepal's day starts at 18:15 UTC. */
export function nepalTodayIso(now: number = Date.now()): string {
  const c = toNepalClock(now);
  return `${c.year}-${String(c.month).padStart(2, '0')}-${String(c.day).padStart(2, '0')}`;
}

/** Wall-clock fields for an instant in any IANA timezone ("Asia/Tokyo", "Europe/London"…) —
 * the reader's place, when it isn't Nepal. Same shape as `toNepalClock`, so the formatters
 * below work for either. An unknown timezone name falls back to Nepal's clock. */
export function toClockInZone(epochMs: number, timeZone: string): NepalClock {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      weekday: 'short',
    }).formatToParts(epochMs);
  } catch {
    return toNepalClock(epochMs);
  }
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? '';
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(value('weekday'));
  return {
    year: Number(value('year')),
    month: Number(value('month')),
    day: Number(value('day')),
    hour: Number(value('hour')) % 24,
    minute: Number(value('minute')),
    second: Number(value('second')),
    weekday,
  };
}

/** Milliseconds until the next 00:00 in Nepal — when the BS date, tithi, yoga… change. */
export function msUntilNepalMidnight(epochMs: number): number {
  const DAY_MS = 24 * 60 * 60_000;
  return DAY_MS - ((epochMs + NEPAL_UTC_OFFSET_MS) % DAY_MS);
}

function nepaliDayPart(hour: number): string {
  if (hour >= 4 && hour <= 11) return 'बिहानको';
  if (hour >= 12 && hour <= 16) return 'दिउँसोको';
  if (hour >= 17 && hour <= 19) return 'बेलुकीको';
  return 'राति'; // 20–3
}

/** e.g. "दिउँसोको ०३:००:१५ PM" */
export function formatNepaliClock(clock: NepalClock): string {
  const hour12 = clock.hour % 12 || 12;
  const pad = (n: number) => String(n).padStart(2, '0');
  const time = toDevanagariDigits(`${pad(hour12)}:${pad(clock.minute)}:${pad(clock.second)}`);
  return `${nepaliDayPart(clock.hour)} ${time} ${clock.hour < 12 ? 'AM' : 'PM'}`;
}

/**
 * Panchang-style time, as printed in a Nepali patro: "बिहानको ५:५४", "साँझको ५:५६".
 * `minutes` counts from 00:00 Nepal time and may pass 1440 (night slots after midnight).
 */
export function formatPatroTime(minutes: number): string {
  const total = Math.round(minutes) % 1440;
  const hour = Math.floor(total / 60);
  const minute = total % 60;
  let part = 'रातको'; // 19–3
  if (hour >= 4 && hour <= 11) part = 'बिहानको';
  else if (hour >= 12 && hour <= 15) part = 'दिउँसोको';
  else if (hour >= 16 && hour <= 18) part = 'साँझको';
  return `${part} ${toDevanagariDigits(`${hour % 12 || 12}:${String(minute).padStart(2, '0')}`)}`;
}

/** "१२ घण्टा २ मिनेट" */
export function formatNepaliDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return `${toDevanagariDigits(h)} घण्टा ${toDevanagariDigits(m)} मिनेट`;
}

/** English counterpart of formatNepaliClock — honors the reader's 12/24-hour setting. */
export function formatEnglishClock(clock: NepalClock, timeFormat: TimeFormat = '12'): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  if (timeFormat === '24') return `${pad(clock.hour)}:${pad(clock.minute)}:${pad(clock.second)}`;
  return `${clock.hour % 12 || 12}:${pad(clock.minute)}:${pad(clock.second)} ${clock.hour < 12 ? 'AM' : 'PM'}`;
}

/** Number with the reader's digits — Devanagari in Nepali mode. */
/** DRF's stock field-validation messages, which Django sends in English
 * whatever the edition — shown under a form field, so /np gets them in
 * Nepali. Anything not listed (a project-specific message) passes through. */
const DRF_MESSAGES_NP: [RegExp, string][] = [
  [/^This field is required\.$/, 'यो विवरण अनिवार्य छ।'],
  [/^This field may not be null\.$/, 'यो विवरण अनिवार्य छ।'],
  [/^This field may not be blank\.$/, 'यो विवरण खाली हुन सक्दैन।'],
  [/^".*" is not a valid choice\.$/, 'छानिएको विकल्प मान्य छैन।'],
  [/^Invalid pk ".*" - object does not exist\.$/, 'छानिएको विकल्प फेला परेन।'],
  [/^A valid integer is required\.$/, 'मान्य अंक चाहिन्छ।'],
];

export function localizeApiMessage(message: string, lang: Lang = 'en'): string {
  if (lang !== 'np') return message;
  return DRF_MESSAGES_NP.find(([pattern]) => pattern.test(message))?.[1] ?? message;
}

/** The noun for a counter — the one place the plural rule lives. English
 * takes `singular` for exactly 1 and `pluralForm` otherwise ("1 view",
 * "0 views", "2 views"). Nepali nouns don't change with number here, so on
 * /np `np` is used for every count (falling back to `pluralForm` when a
 * caller only builds an English sentence). Pair it with `formatCount`:
 * `${formatCount(n, lang)} ${plural(n, 'view', 'views', lang, 'भ्युज')}`. */
export function plural(count: number, singular: string, pluralForm: string, lang: Lang = 'en', np?: string): string {
  if (lang === 'np') return np ?? pluralForm;
  return count === 1 ? singular : pluralForm;
}

export function formatCount(value: number, lang: Lang = 'en'): string {
  return lang === 'np' ? toDevanagariDigits(value.toLocaleString('en-US')) : value.toLocaleString('en-US');
}

/** WMO weather interpretation code (Open-Meteo `weather_code`) → Nepali word. */
export function weatherCodeNp(code: number): string {
  if (code === 0) return 'सफा';
  if (code >= 1 && code <= 3) return 'बादल लागेको';
  if (code === 45 || code === 48) return 'कुहिरो';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'वर्षा'; // drizzle, rain, showers
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'हिउँ';
  if (code >= 95) return 'चट्याङसहित वर्षा';
  return 'मौसम';
}

/** English counterpart of weatherCodeNp. */
export function weatherCodeEn(code: number): string {
  if (code === 0) return 'Clear';
  if (code >= 1 && code <= 3) return 'Cloudy';
  if (code === 45 || code === 48) return 'Fog';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'Rain';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'Snow';
  if (code >= 95) return 'Thunderstorm';
  return 'Weather';
}

export { NepaliDate };
