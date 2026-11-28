import Link from "next/link";
import { PhotoOfTheDayCard } from "@/components/media/PhotoOfTheDayCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { getRashifal } from "@/features/calendar/api";
import { getPhotoOfTheDay } from "@/features/media/api";
import { PERIOD_LABELS, PERIODS, SIGNS, SIGN_LABELS_EN, SIGN_LABELS_NP, SIGN_SYMBOLS } from "@/features/calendar/rashifal-labels";
import type { RashifalPeriod } from "@/features/calendar/types";
import { nepalTodayIso, pickBilingual } from "@/lib/format";
import { editionHref, type Edition } from "@/lib/edition";
import { safely } from "@/lib/safe";
import { getSession } from "@/lib/session";

const PERIOD_HEADINGS: Record<RashifalPeriod, { en: string; np: string }> = {
  daily: { en: "Today's Rashifal", np: "आजको राशिफल" },
  weekly: { en: "This Week's Rashifal", np: "यस हप्ताको राशिफल" },
  monthly: { en: "This Month's Rashifal", np: "यस महिनाको राशिफल" },
};

export const metadata = { title: "Rashifal" };

export default async function RashifalPage({
  params,
  searchParams,
}: {
  params: Promise<{ edition: Edition }>;
  searchParams: Promise<{ period?: string }>;
}) {
  const { edition } = await params;
  const { period: periodParam } = await searchParams;
  const period: RashifalPeriod = PERIODS.includes(periodParam as RashifalPeriod)
    ? (periodParam as RashifalPeriod)
    : "daily";

  const today = nepalTodayIso();
  const session = await getSession(edition);
  const [rashifal, photoOfTheDay] = await Promise.all([
    safely(getRashifal({ period, date: today }), {
      count: 0,
      next: null,
      previous: null,
      results: [],
    }),
    safely(getPhotoOfTheDay(edition, session.accessToken), null),
  ]);
  // The API orders by sign code (alphabetical); readers expect zodiac order, Aries first.
  const readings = [...rashifal.results].sort((a, b) => SIGNS.indexOf(a.sign) - SIGNS.indexOf(b.sign));

  return (
    <div>
      <PageHeader
        icon="🔮"
        title={pickBilingual(PERIOD_HEADINGS[period].en, PERIOD_HEADINGS[period].np, session.lang)}
        description={pickBilingual(
          "Your horoscope for all 12 zodiac signs — pick a sign for the full reading.",
          "सबै १२ राशिको राशिफल — पूरा राशिफलको लागि आफ्नो राशि छान्नुहोस्।",
          session.lang,
        )}
        actions={
          <div role="tablist" className="flex items-center gap-2">
            {PERIODS.map((p) => (
              <Link
                key={p}
                href={editionHref(edition, `/rashifal?period=${p}`)}
                role="tab"
                aria-selected={p === period}
                className={
                  p === period
                    ? "rounded-full bg-brand px-4 py-1.5 text-sm font-semibold text-white"
                    : "rounded-full border border-neutral-300 px-4 py-1.5 text-sm font-semibold text-neutral-700 hover:border-neutral-950 hover:text-neutral-950 dark:border-neutral-700 dark:text-neutral-300 dark:hover:border-white dark:hover:text-white"
                }
              >
                {pickBilingual(PERIOD_LABELS[p].en, PERIOD_LABELS[p].np, session.lang)}
              </Link>
            ))}
            <span className="ml-1 hidden text-sm text-neutral-500 sm:inline">{today}</span>
          </div>
        }
      />

      {rashifal.results.length === 0 ? (
        // Django always has today's readings, so an empty list means the API
        // itself couldn't be reached (see safely() above).
        <EmptyState
          title={pickBilingual("Rashifal is unavailable right now", "राशिफल अहिले उपलब्ध छैन", session.lang)}
          description={pickBilingual("Please try again in a little while.", "कृपया केही समयपछि फेरि प्रयास गर्नुहोस्।", session.lang)}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
          {readings.map((entry) => (
            <Link
              key={entry.id}
              href={editionHref(edition, `/rashifal/${entry.sign}?period=${period}`)}
              className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-brand hover:bg-brand/5 hover:shadow-md dark:border-neutral-800 dark:bg-neutral-950"
            >
              <div className="flex items-center gap-3">
                <span
                  aria-hidden
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand/10 text-2xl text-brand"
                >
                  {SIGN_SYMBOLS[entry.sign]}
                </span>
                <h3 className="font-semibold text-neutral-900">
                  {pickBilingual(SIGN_LABELS_EN[entry.sign], SIGN_LABELS_NP[entry.sign], session.lang)}
                </h3>
              </div>
              <p className="mt-3 text-base leading-relaxed text-neutral-700">
                {pickBilingual(entry.prediction_en, entry.prediction_np, session.lang)}
              </p>
            </Link>
          ))}
        </div>
      )}

      {photoOfTheDay && (
        <PhotoOfTheDayCard photo={photoOfTheDay} lang={session.lang} edition={edition} isAuthenticated={session.isAuthenticated} variant="section" className="mt-12" />
      )}
    </div>
  );
}
