import Link from 'next/link';
import { NewsGridCard } from '@/components/news/NewsGridCard';
import { getNewsFeed } from '@/features/news/api';
import { sortByLatest } from '@/features/news/client-ranking';
import type { CategoryTree, NewsListItem } from '@/features/news/types';
import { pickBilingual, type Lang } from '@/lib/format';
import { editionHref, type Edition } from '@/lib/edition';
import { safely } from '@/lib/safe';
import type { Paginated } from '@/types/api';

const EMPTY_FEED: Paginated<NewsListItem> = { count: 0, next: null, previous: null, results: [] };

/** One category's homepage section — heading links to `/category/[slug]`
 * (see app/category/[slug]/page.tsx), which lists the rest of the category's
 * articles. This row itself only ever shows the 3 most recently published
 * ones (4 when `columns={4}`, used for the full-width rows) — pulls a larger
 * pool and sorts client-side by recency (no `?ordering=-published_at` on the
 * backend yet, same reason client-ranking.ts#sortByLatest exists). Renders
 * as soon as the category has one published story (not counting `excludeIds`),
 * and nothing when it has none. */
export async function CategoryRow({
  category,
  lang = 'en',
  edition,
  columns = 3,
  excludeIds = [],
  compact = false,
}: {
  category: CategoryTree;
  lang?: Lang;
  edition: Edition;
  columns?: 3 | 4;
  /** Stories already shown elsewhere on the page (e.g. the article being read), so they don't repeat here. */
  excludeIds?: number[];
  /** Two cards per row with tighter spacing below `sm` (the article page's rows); `sm` up is unchanged. */
  compact?: boolean;
}) {
  const feed = await safely(getNewsFeed({ edition, category: category.id, page_size: 16 }), EMPTY_FEED);
  // Skip `excludeIds` — unless that would leave the row empty (a category
  // whose only story is the one being read still gets its section).
  const unshown = feed.results.filter((a) => !excludeIds.includes(a.id));
  const latest = sortByLatest(unshown.length > 0 ? unshown : feed.results).slice(0, columns);
  if (latest.length === 0) return null;

  return (
    <section className={`first:mt-0 sm:mt-16 sm:first:mt-0 ${compact ? 'mt-8' : 'mt-16'}`}>
      <Link
        href={editionHref(edition, `/category/${category.slug}`)}
        className={`group flex items-center justify-between border-b-2 border-brand pb-2 sm:mb-6 ${compact ? 'mb-3' : 'mb-6'}`}
      >
        <h2 className={`font-extrabold tracking-wide text-neutral-900 uppercase group-hover:text-brand sm:text-2xl ${compact ? 'text-lg' : 'text-xl'}`}>
          {pickBilingual(category.name, category.name_np, lang)}
        </h2>
        <span className="text-sm font-semibold text-brand opacity-0 transition-opacity group-hover:opacity-100">
          {pickBilingual('See all', 'सबै हेर्नुहोस्', lang)} →
        </span>
      </Link>

      <div
        className={`grid sm:gap-x-12 sm:gap-y-12 ${compact ? 'grid-cols-2 gap-x-3 gap-y-5' : 'grid-cols-1 gap-x-12 gap-y-12'} ${
          columns === 4 ? 'sm:grid-cols-2 lg:grid-cols-4 lg:gap-x-8' : 'sm:grid-cols-3'
        }`}
      >
        {latest.map((article) => (
          <NewsGridCard
            key={article.id}
            article={article}
            lang={lang}
            edition={edition}
            compact={compact}
            sizes={
              columns === 4
                ? `(min-width: 1024px) 25vw, ${compact ? '50vw' : '(min-width: 640px) 50vw, 100vw'}`
                : `(min-width: 640px) 33vw, ${compact ? '50vw' : '100vw'}`
            }
          />
        ))}
      </div>
    </section>
  );
}
