import Link from 'next/link';
import { pickBilingual, type Lang } from '@/lib/format';
import { editionHref, type Edition } from '@/lib/edition';

/** Button on /calendar/[bsDate] that leads to the full rashifal section (/rashifal). */
export function DayRashifal({ lang, edition }: { lang: Lang; edition: Edition }) {
  return (
    <Link
      href={editionHref(edition, '/rashifal')}
      className="mt-8 inline-flex items-center gap-2 rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand/90"
    >
      <span aria-hidden>🔮</span>
      {pickBilingual('View Horoscope', 'राशिफल हेर्नुहोस्', lang)}
      <span aria-hidden>→</span>
    </Link>
  );
}
