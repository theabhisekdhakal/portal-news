import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EmptyState } from "@/components/ui/EmptyState";
import { getRashifal } from "@/features/calendar/api";
import { PERIOD_LABELS, PERIODS, SIGNS, SIGN_LABELS_EN, SIGN_LABELS_NP, SIGN_SYMBOLS } from "@/features/calendar/rashifal-labels";
import type { RashifalPeriod, RashifalSign } from "@/features/calendar/types";
import { nepalTodayIso, pickBilingual } from "@/lib/format";
import { editionHref, type Edition } from "@/lib/edition";
import { safely } from "@/lib/safe";
import { getSession } from "@/lib/session";

const VALID_SIGNS = Object.keys(SIGN_LABELS_EN) as RashifalSign[];

function isValidSign(value: string): value is RashifalSign {
  return (VALID_SIGNS as string[]).includes(value);
}

export async function generateMetadata({ params }: { params: Promise<{ sign: string }> }): Promise<Metadata> {
  const { sign } = await params;
  return { title: isValidSign(sign) ? `${SIGN_LABELS_EN[sign]} Rashifal` : "Rashifal" };
}

export default async function RashifalSignPage({
  params,
  searchParams,
}: {
  params: Promise<{ edition: Edition; sign: string }>;
  searchParams: Promise<{ period?: string }>;
}) {
  const { edition, sign: signParam } = await params;
  if (!isValidSign(signParam)) notFound();
  const sign = signParam;
  const href = (path: string) => editionHref(edition, path);

  const { period: periodParam } = await searchParams;
  const period: RashifalPeriod = PERIODS.includes(periodParam as RashifalPeriod)
    ? (periodParam as RashifalPeriod)
    : "daily";

  const today = nepalTodayIso();
  const [rashifal, session] = await Promise.all([
    safely(getRashifal({ sign, period, date: today }), {
      count: 0,
      next: null,
      previous: null,
      results: [],
    }),
    getSession(edition),
  ]);
  const entry = rashifal.results[0] ?? null;
  const lang = session.lang;

  return (
    <div className="max-w-3xl">
      <Link
        href={href('/rashifal')}
        className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-neutral-300 py-1.5 pr-4 pl-3 text-sm font-medium text-neutral-700 transition-colors hover:border-brand hover:bg-brand/5 hover:text-brand dark:border-neutral-700 dark:text-neutral-300"
      >
        <svg aria-hidden viewBox="0 0 20 20" fill="none" className="h-4 w-4">
          <path d="M12 15.5 6.5 10 12 4.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {pickBilingual("Back to Rashifal", "राशिफलमा फर्कनुहोस्", lang)}
      </Link>

      {/* One card: who (sign + date), which period, then the reading. */}
      <article className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm dark:border-neutral-800 dark:bg-neutral-950">
        <header className="flex items-center gap-4 bg-brand/5 p-5 dark:bg-brand/10">
          <span aria-hidden className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white text-4xl text-brand shadow-sm ring-1 ring-brand/20 dark:bg-neutral-900">
            {SIGN_SYMBOLS[sign]}
          </span>
          <div>
            <h1 className="text-3xl font-bold text-neutral-950 dark:text-white">{pickBilingual(SIGN_LABELS_EN[sign], SIGN_LABELS_NP[sign], lang)}</h1>
            <p className="text-sm text-neutral-500 dark:text-neutral-400">
              {pickBilingual(PERIOD_LABELS[period].en, PERIOD_LABELS[period].np, lang)} · {today}
            </p>
          </div>
        </header>

        <div role="tablist" className="flex flex-wrap gap-2 border-y border-neutral-200 px-5 py-3 dark:border-neutral-800">
          {PERIODS.map((p) => (
            <Link
              key={p}
              href={href(`/rashifal/${sign}?period=${p}`)}
              role="tab"
              aria-selected={p === period}
              className={
                p === period
                  ? "rounded-full bg-brand px-4 py-2.5 text-sm font-semibold text-white"
                  : "rounded-full border border-neutral-300 px-4 py-2.5 text-sm font-semibold text-neutral-700 hover:border-neutral-950 hover:text-neutral-950 dark:border-neutral-700 dark:text-neutral-300 dark:hover:border-white dark:hover:text-white"
              }
            >
              {pickBilingual(PERIOD_LABELS[p].en, PERIOD_LABELS[p].np, lang)}
            </Link>
          ))}
        </div>

        <div className="p-5">
          {entry ? (
            <p className="text-lg leading-relaxed text-neutral-800 dark:text-neutral-200">{pickBilingual(entry.prediction_en, entry.prediction_np, lang)}</p>
          ) : (
            <EmptyState
              title={pickBilingual("Rashifal is unavailable right now", "राशिफल अहिले उपलब्ध छैन", lang)}
              description={pickBilingual("Please try again in a little while.", "कृपया केही समयपछि फेरि प्रयास गर्नुहोस्।", lang)}
            />
          )}
        </div>
      </article>

      {/* Jump straight to another sign, keeping the chosen period. */}
      <nav aria-label={pickBilingual("Other signs", "अन्य राशि", lang)} className="mt-6">
        <h2 className="mb-2 text-sm font-bold tracking-wide text-neutral-500 uppercase dark:text-neutral-400">
          {pickBilingual("Other signs", "अन्य राशि", lang)}
        </h2>
        <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6">
          {SIGNS.filter((s) => s !== sign).map((s) => (
            <li key={s}>
              <Link
                href={href(`/rashifal/${s}?period=${period}`)}
                className="flex flex-col items-center gap-1 rounded-xl border border-neutral-200 bg-white px-1 py-2.5 text-center transition-colors hover:border-brand hover:bg-brand/5 dark:border-neutral-800 dark:bg-neutral-950"
              >
                <span aria-hidden className="text-xl text-brand">
                  {SIGN_SYMBOLS[s]}
                </span>
                <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">{pickBilingual(SIGN_LABELS_EN[s], SIGN_LABELS_NP[s], lang)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
