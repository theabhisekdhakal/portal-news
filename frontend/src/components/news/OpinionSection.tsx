import { getCategories, getNewsFeed } from '@/features/news/api';
import { sortByLatest } from '@/features/news/client-ranking';
import type { NewsListItem } from '@/features/news/types';
import { pickBilingual, type Lang } from '@/lib/format';
import type { Edition } from '@/lib/edition';
import { safely } from '@/lib/safe';
import type { Paginated } from '@/types/api';
import { SidebarArticleList } from './SidebarArticleList';

const EMPTY_FEED: Paginated<NewsListItem> = { count: 0, next: null, previous: null, results: [] };
const MAX_PIECES = 6;

/**
 * "Opinion" sidebar — op-eds written by contributors, grouped under a top-level
 * "Opinion" category whose children are the actual topics (Science & Technology,
 * Society, ...) via the existing `Category.parent` field — no new content type
 * needed on the backend, just that category + its children.
 * Pieces can also be filed directly under "Opinion" itself (no topic).
 * Renders nothing until that category has a published piece.
 *
 * On a category/article page, pass `search` (the current category's name) to
 * narrow this to op-eds that actually mention it, instead of always showing
 * the same generic latest pieces regardless of what's being read.
 */
export async function OpinionSection({ lang = 'en', edition, search }: { lang?: Lang; edition: Edition; search?: string }) {
  const categories = await safely(getCategories(edition), []);
  const opinion = categories.find((c) => c.slug === 'opinion');
  if (!opinion) return null;

  // `?category=<opinion>` also matches its child topics (backend
  // news/filters.py), so pieces filed directly under "Opinion" or under any
  // of its topics come back from this one call.
  const loadPieces = async (query?: string) => {
    const feed = await safely(getNewsFeed({ edition, category: opinion.id, page_size: MAX_PIECES, search: query }), EMPTY_FEED);
    return sortByLatest(feed.results).slice(0, MAX_PIECES);
  };

  let pieces = await loadPieces(search);
  // Nothing mentions the current topic — fall back to the latest op-eds so the section is never empty.
  if (search && pieces.length === 0) pieces = await loadPieces();
  if (pieces.length === 0) return null;

  return (
    <section className="mt-6 sm:mt-8">
      <h2 className="border-b-2 border-brand pb-1.5 text-lg font-extrabold tracking-wide text-neutral-900 uppercase sm:text-2xl">
        {pickBilingual('Opinion', 'विचार', lang)}
      </h2>
      <SidebarArticleList articles={pieces} lang={lang} edition={edition} />
    </section>
  );
}
