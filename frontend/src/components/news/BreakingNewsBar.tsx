import type { NewsListItem } from '@/features/news/types';
import { ShortcutButtons } from '@/components/layout/ShortcutButtons';
import { BreakingNewsTicker } from './BreakingNewsTicker';
import { pickBilingual, type Lang } from '@/lib/format';
import type { Edition } from '@/lib/edition';

/** The bar also carries the Calendar and Horoscope buttons at its right end (the home page has no
 * corner dock — see PageShortcuts); with no breaking story they fall back to a plain row.
 *
 * Shows the edition's breaking headlines (`getBreakingNews` — up to 3, newest
 * first) as a continuous TV-style right-to-left crawl (BreakingNewsTicker).
 * When a 4th is published, the next refresh (revalidated every 60s) drops the
 * oldest, which goes back to being a normal story in its own category once
 * its details are written. */
export function BreakingNewsBar({ items, lang = 'en', edition }: { items: NewsListItem[]; lang?: Lang; edition: Edition }) {
  if (items.length === 0) return <ShortcutButtons edition={edition} variant="row" />;

  return (
    <div className="mb-4 flex items-stretch overflow-hidden border-y border-brand/30 bg-white sm:rounded-md sm:border">
      {/* Breaking badge */}
      <span className="flex shrink-0 items-center gap-1.5 self-stretch bg-brand px-2.5 py-3 text-[10px] font-bold tracking-widest text-white uppercase sm:px-4 sm:py-4 sm:text-sm sm:font-normal sm:tracking-wide">
        <span className="relative flex h-2 w-2 sm:h-2.5 sm:w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white/70" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-white sm:h-2.5 sm:w-2.5" />
        </span>
        {pickBilingual('Breaking', 'ताजा खबर', lang)}
      </span>

      {/* Ticker — takes all remaining space */}
      <div className="min-w-0 flex-1">
        <BreakingNewsTicker items={items} lang={lang} edition={edition} />
      </div>

      {/* Shortcut buttons — icon-only on mobile, icon+label on sm+ */}
      <ShortcutButtons edition={edition} variant="bar" />
    </div>
  );
}
