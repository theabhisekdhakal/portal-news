import Link from 'next/link';
import { SIGNS, SIGN_LABELS_EN, SIGN_LABELS_NP, SIGN_SYMBOLS } from '@/features/calendar/rashifal-labels';
import { nepalTodayIso, pickBilingual, type Lang } from '@/lib/format';
import { editionHref, type Edition } from '@/lib/edition';

/** Homepage "Horoscope" widget — a compact, eye-catching grid of all 12 signs
 * (full daily readings live at /rashifal/[sign]) with a hover/tap "pop" so it
 * reads as playful rather than another plain news list in the sidebar. */
export function HoroscopeWidget({ lang = 'en', edition }: { lang?: Lang; edition: Edition }) {
  const today = nepalTodayIso();

  return (
    <section className="mt-6 overflow-hidden rounded-lg border border-brand/20 bg-gradient-to-br from-brand/5 via-white to-accent/10 p-4">
      <div className="mb-1 flex items-center justify-between border-b-2 border-brand pb-1.5">
        <h2 className="flex items-center gap-1.5 text-xl font-extrabold tracking-wide text-neutral-900 uppercase sm:text-2xl">
          <span aria-hidden>🔮</span>
          {pickBilingual('Horoscope', 'राशिफल', lang)}
        </h2>
        <Link href={editionHref(edition, '/rashifal')} className="text-sm font-semibold text-brand hover:underline">
          {pickBilingual('See all', 'सबै हेर्नुहोस्', lang)}
        </Link>
      </div>
      <p className="mb-3 text-xs text-neutral-500">{today}</p>

      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {SIGNS.map((sign) => (
          <Link
            key={sign}
            href={editionHref(edition, `/rashifal/${sign}`)}
            className="group flex flex-col items-center gap-1 rounded-lg border border-transparent bg-white/70 py-2.5 text-center transition-all duration-200 ease-out hover:-translate-y-1 hover:scale-110 hover:border-brand hover:bg-white hover:shadow-lg active:scale-95"
          >
            <span
              aria-hidden
              className="flex h-9 w-9 items-center justify-center rounded-full bg-brand/10 text-xl text-brand transition-transform duration-200 group-hover:scale-110"
            >
              {SIGN_SYMBOLS[sign]}
            </span>
            <span className="text-[11px] font-semibold text-neutral-700 group-hover:text-brand">
              {pickBilingual(SIGN_LABELS_EN[sign], SIGN_LABELS_NP[sign], lang)}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
