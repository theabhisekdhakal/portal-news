import Link from "next/link";
import { notFound } from "next/navigation";
import { DayPanchangSummary, DayPhalaTables } from "@/components/calendar/DayPanchangCard";
import { DayRashifal } from "@/components/calendar/DayRashifal";
import { NewsCard } from "@/components/news/NewsCard";
import { NoteCard } from "@/components/notes/NoteCard";
import { NoteForm } from "@/components/notes/NoteForm";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { getCalendarDay } from "@/features/calendar/api";
import { eventSearchTerms, getDayEvents } from "@/features/calendar/day-events";
import { festivalLabelEn } from "@/features/calendar/festival-labels";
import { getNewsForEvent } from "@/features/news/api";
import { saveNoteAction } from "@/features/notes/actions";
import { listNotes } from "@/features/notes/api";
import { ApiError } from "@/lib/api-client";
import { getDayPanchang } from "@/lib/day-panchang";
import { pickBilingual } from "@/lib/format";
import { editionHref, type Edition } from "@/lib/edition";
import { safely } from "@/lib/safe";
import { getSession } from "@/lib/session";
import type { Metadata } from "next";

/** The Django row for the day, or null when it has none (404) or Django is unreachable — the
 * page still has the locally computed panchang, so it must not depend on this. */
async function loadDay(bsDate: string) {
  try {
    return await getCalendarDay(bsDate);
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 404) && process.env.NODE_ENV !== "production") {
      console.error("[api] calendar day failed, using panchang only:", error);
    }
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ bsDate: string }> }): Promise<Metadata> {
  const { bsDate } = await params;
  return { title: `BS calendar — ${bsDate}` };
}

const navLink =
  "inline-flex items-center gap-1 rounded-full border border-neutral-300 bg-white px-3.5 py-1.5 text-sm font-semibold text-neutral-700 transition-colors hover:border-brand hover:text-brand dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-200";

export default async function CalendarDayPage({ params }: { params: Promise<{ edition: Edition; bsDate: string }> }) {
  const { edition, bsDate } = await params;
  const href = (path: string) => editionHref(edition, path);
  // The panchang is computed locally, so it is ready instantly; Django's row only adds to it.
  const panchang = getDayPanchang(bsDate);
  const [day, session] = await Promise.all([loadDay(bsDate), getSession(edition)]);
  if (!day && !panchang) notFound();
  const adIso = day?.ad_date ?? panchang!.isoDate;

  // English mode shows only the AD date: the BS date and tithi have no English form, and
  // event names only have one when they are a known major festival (see festival-labels.ts).
  const isEnglish = session.lang === "en";
  // Nepali mode shows the full panchang (which includes the tithi); English has no form of it.
  const showPanchang = !isEnglish && panchang !== null;
  // Every event on the day (API + panchang), shown in the reader's language.
  const dayEvents = getDayEvents(adIso, day);
  const events = isEnglish
    ? dayEvents.events.map((e) => festivalLabelEn(e)).filter((e): e is string => Boolean(e))
    : dayEvents.events;
  // Posts about the festival/event: searched by the Nepali name and the English name, since
  // the backend matches both languages' title/body.
  const searchTerms = eventSearchTerms(dayEvents);
  const [relatedNews, dayNotes] = await Promise.all([
    searchTerms.length
      ? safely(getNewsForEvent(searchTerms, { edition, ward: session.wardId, accessToken: session.accessToken }), [])
      : [],
    // The reader's own notes pinned to this day — logged-in readers only.
    session.accessToken ? safely(listNotes(session.accessToken, { date: adIso }).then((page) => page.results), []) : null,
  ]);
  const adLong = new Date(`${adIso}T00:00:00Z`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

  const title = isEnglish ? adLong : (panchang?.bsLabel ?? day?.bs_date ?? bsDate);
  const hasNothing = !showPanchang && events.length === 0 && !(isEnglish ? false : day?.tithi);

  return (
    <div>
      <p className="mb-3 text-sm">
        <Link href={href('/calendar')} className="font-medium text-brand hover:underline">
          ← {pickBilingual("Back to Calendar", "पात्रोमा फर्कनुहोस्", session.lang)}
        </Link>
      </p>

      <PageHeader
        icon="📅"
        title={title}
        description={isEnglish ? undefined : `${pickBilingual("Gregorian:", "अंग्रेजी मिति:", session.lang)} ${adIso}`}
        actions={
          panchang && (
            <nav aria-label={pickBilingual("Change day", "दिन बदल्नुहोस्", session.lang)} className="flex gap-2">
              {panchang.prevBs && (
                <Link href={href(`/calendar/${panchang.prevBs}`)} className={navLink}>
                  ← {pickBilingual("Previous day", "अघिल्लो दिन", session.lang)}
                </Link>
              )}
              {panchang.nextBs && (
                <Link href={href(`/calendar/${panchang.nextBs}`)} className={navLink}>
                  {pickBilingual("Next day", "अर्को दिन", session.lang)} →
                </Link>
              )}
            </nav>
          )
        }
      />

      <div className={showPanchang ? "grid grid-cols-1 gap-8 lg:grid-cols-[1fr_380px] lg:gap-10" : "max-w-3xl"}>
        <div className="min-w-0 space-y-8">
          {(dayEvents.isHoliday || events.length > 0) && (
            <section className="rounded-xl border border-brand/30 bg-brand/5 p-4 dark:bg-brand/10">
              <div className="flex flex-wrap items-center gap-2">
                <span aria-hidden className="text-xl">
                  🎉
                </span>
                {events.map((event) => (
                  <span key={event} className="text-lg font-bold text-neutral-950 dark:text-white">
                    {event}
                  </span>
                ))}
                {dayEvents.isHoliday && (
                  <span className="rounded-full bg-brand px-3 py-1 text-xs font-semibold text-white">
                    {pickBilingual("Public holiday", "सार्वजनिक बिदा", session.lang)}
                  </span>
                )}
              </div>
            </section>
          )}

          {dayNotes && (
            <section aria-labelledby="day-notes-heading">
              <h2 id="day-notes-heading" className="mb-3 flex items-baseline justify-between gap-3 border-b-2 border-brand pb-1 text-xl font-bold">
                {pickBilingual("My notes", "मेरा नोटहरू", session.lang)}
                <Link href={href("/me/notes")} className="text-sm font-medium text-brand hover:underline">
                  {pickBilingual("All notes", "सबै नोटहरू", session.lang)} →
                </Link>
              </h2>
              <div className="space-y-3">
                {dayNotes.map((note) => (
                  <NoteCard key={note.id} note={note} edition={edition} lang={session.lang} showDate={false} />
                ))}
                <details className="rounded-lg border border-dashed border-neutral-300 p-4 dark:border-neutral-700" open={dayNotes.length === 0}>
                  <summary className="cursor-pointer text-sm font-semibold text-brand">
                    + {pickBilingual("Add a note for this day", "यो दिनको लागि नोट थप्नुहोस्", session.lang)}
                  </summary>
                  <div className="mt-3">
                    <NoteForm lang={session.lang} action={saveNoteAction.bind(null, edition, null)} fixedDate={adIso} />
                  </div>
                </details>
              </div>
            </section>
          )}

          {searchTerms.length > 0 && (
            <section aria-labelledby="day-news-heading">
              <h2 id="day-news-heading" className="mb-2 border-b-2 border-brand pb-1 text-xl font-bold">
                {pickBilingual("News about this day", "यस दिनसम्बन्धी समाचार", session.lang)}
              </h2>
              {relatedNews.length === 0 ? (
                <EmptyState title={pickBilingual("No posts published about this yet", "यसबारे अहिलेसम्म कुनै समाचार प्रकाशित छैन", session.lang)} />
              ) : (
                relatedNews.map((article) => <NewsCard key={article.id} article={article} lang={session.lang} edition={edition} />)
              )}
            </section>
          )}

          {showPanchang && <DayPhalaTables panchang={panchang} />}

          {hasNothing && (
            <EmptyState title={pickBilingual("No details published for this date yet", "यो मितिको लागि अहिलेसम्म विवरण प्रकाशित छैन", session.lang)} />
          )}

          <DayRashifal lang={session.lang} edition={edition} />
        </div>

        {showPanchang && (
          <aside aria-label="पञ्चाङ्ग" className="min-w-0 lg:sticky lg:top-4 lg:self-start">
            <DayPanchangSummary panchang={panchang} />
          </aside>
        )}
      </div>
    </div>
  );
}
