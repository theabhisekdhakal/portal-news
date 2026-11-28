import { AdSlot } from "@/components/ads/AdSlot";
import { BsDateJump } from "@/components/calendar/BsDateJump";
import { BsMonthCalendar } from "@/components/calendar/BsMonthCalendar";
import { TodayWidget } from "@/components/calendar/TodayWidget";
import { UpcomingEventsWidget } from "@/components/calendar/UpcomingEventsWidget";
import { PhotoOfTheDayCard } from "@/components/media/PhotoOfTheDayCard";
import { PageHeader } from "@/components/ui/PageHeader";
import { getCalendarDay } from "@/features/calendar/api";
import { getPhotoOfTheDay } from "@/features/media/api";
import { dayEventLabel, getDayEvents, getEventHref, nepalTodayIso } from "@/features/calendar/day-events";
import { festivalLabelEn } from "@/features/calendar/festival-labels";
import { getUpcomingSpecialDays } from "@/features/calendar/upcoming-events";
import { bsDateKey, getTodayBs, NepaliDate, pickBilingual } from "@/lib/format";
import { editionHref, type Edition } from "@/lib/edition";
import { safely } from "@/lib/safe";
import { getTodaySummary } from "@/lib/today";
import { getSession } from "@/lib/session";

export const metadata = { title: "Calendar" };

const MIN_BS_YEAR = NepaliDate.minSupportedNepaliDate().getYear();
const MAX_BS_YEAR = NepaliDate.maxSupportedNepaliDate().getYear();
const MIN_AD_YEAR = NepaliDate.minSupportedDate().getFullYear();
const MAX_AD_YEAR = NepaliDate.maxSupportedDate().getFullYear();

export default async function CalendarPage({
  params,
  searchParams,
}: {
  params: Promise<{ edition: Edition }>;
  searchParams: Promise<{ y?: string; m?: string }>;
}) {
  const { edition } = await params;
  const { y, m } = await searchParams;
  const session = await getSession(edition);
  const todayBs = getTodayBs();
  const todayBsKey = bsDateKey(todayBs);
  const todayAd = new Date();

  // English mode shows the Gregorian (AD) month grid, Nepali mode shows the BS
  // grid — so `y`/`m` mean "AD year/month" in English and "BS year/month" in
  // Nepali. `m` is presented 1-indexed in the URL either way.
  let year: number;
  let month: number;
  if (session.lang === "en") {
    year = Number(y ?? todayAd.getFullYear());
    month = Number(m ?? todayAd.getMonth() + 1) - 1;
    if (!Number.isInteger(year) || year < MIN_AD_YEAR || year > MAX_AD_YEAR) year = todayAd.getFullYear();
    if (!Number.isInteger(month) || month < 0 || month > 11) month = todayAd.getMonth();
  } else {
    year = Number(y ?? todayBs.getYear());
    month = Number(m ?? todayBs.getMonth() + 1) - 1;
    if (!Number.isInteger(year) || year < MIN_BS_YEAR || year > MAX_BS_YEAR) year = todayBs.getYear();
    if (!Number.isInteger(month) || month < 0 || month > 11) month = todayBs.getMonth();
  }

  const [todayCalendarDay, todaySummary, photoOfTheDay] = await Promise.all([
    safely(getCalendarDay(todayBsKey), null),
    safely(getTodaySummary(), null),
    safely(getPhotoOfTheDay(edition, session.accessToken), null),
  ]);
  // Tithi has no English form at all, and event names only have one when
  // they're a known major festival/holiday — see festival-labels.ts.
  const todayEventLabel = session.lang === "en" ? festivalLabelEn(todayCalendarDay?.event ?? "") : todayCalendarDay?.event;
  const todaySpecial = getDayEvents(nepalTodayIso(), todayCalendarDay);
  const todayEventHref = todaySpecial.isSpecial
    ? editionHref(edition, await getEventHref(todayBsKey, todaySpecial, { edition, ward: session.wardId, accessToken: session.accessToken }))
    : "";
  // English mode shows only the AD grid — the festival/holiday list is Nepali-only
  // content (tithi + event names have no English form beyond a handful of known
  // festivals, see festival-labels.ts), so it stays off the English edition.
  const upcomingSpecialDays = session.lang === "np" ? getUpcomingSpecialDays(nepalTodayIso()) : [];

  return (
    <div>
      <PageHeader
        icon="📅"
        title={pickBilingual("Calendar", "पात्रो", session.lang)}
        description={pickBilingual(
          "Bikram Sambat calendar with tithi, festivals and public holidays — pick a day for its full panchang.",
          "तिथि, चाडपर्व र सार्वजनिक बिदासहितको विक्रम सम्वत् पात्रो — पूरा पञ्चाङ्गको लागि कुनै दिन छान्नुहोस्।",
          session.lang,
        )}
      />

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-neutral-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-950 lg:col-span-1">
          {/* One "today" block: date, live clock, weather (and in Nepali mode the lunar date + panchang). */}
          <TodayWidget initial={todaySummary} lang={session.lang} timeFormat={session.timeFormat}
            bare
            special={todaySpecial.isSpecial ? { href: todayEventHref, label: dayEventLabel(todaySpecial, session.lang) } : undefined}
          />
          {todayEventLabel && (
            <p className="mt-3 text-sm">
              <span className="text-neutral-500">{pickBilingual("Event:", "कार्यक्रम:", session.lang)}</span>{" "}
              <span className="font-medium text-neutral-900">{todayEventLabel}</span>
            </p>
          )}
          {todayCalendarDay?.is_holiday && (
            <span className="mt-3 inline-block rounded-full bg-brand px-3 py-1 text-xs font-semibold text-white">
              {pickBilingual("Public holiday", "सार्वजनिक बिदा", session.lang)}
            </span>
          )}

          <div className="mt-4 border-t border-neutral-200 pt-4">
            <p className="mb-1 text-sm font-medium text-neutral-700">
              {pickBilingual("Jump to a BS date", "बि.स. मिति खोज्नुहोस्", session.lang)}
            </p>
            <BsDateJump lang={session.lang} edition={edition} />
          </div>

          <AdSlot slot="home_side" edition={edition} className="mt-4" />
        </div>

        <div className={session.lang === "np" ? "lg:col-span-2" : "lg:col-span-3"}>
          <BsMonthCalendar year={year} month={month} todayBsKey={todayBsKey} lang={session.lang} edition={edition} />
        </div>

        {session.lang === "np" && (
          <div className="md:col-span-2 lg:col-span-1">
            <UpcomingEventsWidget days={upcomingSpecialDays} lang={session.lang} edition={edition} />
          </div>
        )}
      </div>

      {photoOfTheDay && (
        <PhotoOfTheDayCard photo={photoOfTheDay} lang={session.lang} edition={edition} isAuthenticated={session.isAuthenticated} variant="section" className="mt-12" />
      )}

      <AdSlot slot="home_top" edition={edition} className="mt-8" />
    </div>
  );
}
