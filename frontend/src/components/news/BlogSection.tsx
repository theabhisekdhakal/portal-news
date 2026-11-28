import Link from 'next/link';
import { getNewsFeed } from '@/features/news/api';
import { sortByLatest } from '@/features/news/client-ranking';
import type { CategoryTree, NewsListItem } from '@/features/news/types';
import { pickBilingual, type Lang } from '@/lib/format';
import { editionHref, type Edition } from '@/lib/edition';
import { safely } from '@/lib/safe';
import type { Paginated } from '@/types/api';
import { SidebarArticleList } from './SidebarArticleList';

const EMPTY_FEED: Paginated<NewsListItem> = { count: 0, next: null, previous: null, results: [] };
const MAX_PIECES = 6;

/** Sidebar "Blog" section — sits under OpinionSection with the exact same
 * card layout (see SidebarArticleList), instead of taking a full-width row
 * among the other categories (see app/page.tsx).
 *
 * On a category/article page, pass `search` (the current category's name) to
 * narrow this to posts that actually mention it, instead of always showing
 * the same generic latest posts regardless of what's being read. */
export async function BlogSection({ category, lang = 'en', edition, search }: { category: CategoryTree; lang?: Lang; edition: Edition; search?: string }) {
  let feed = await safely(getNewsFeed({ edition, category: category.id, page_size: MAX_PIECES, search }), EMPTY_FEED);
  // Nothing mentions the current topic — fall back to the latest posts so the section is never empty.
  if (search && feed.results.length === 0) {
    feed = await safely(getNewsFeed({ edition, category: category.id, page_size: MAX_PIECES }), EMPTY_FEED);
  }
  const latest = sortByLatest(feed.results).slice(0, MAX_PIECES);
  if (latest.length === 0) return null;

  return (
    <section className="mt-6 sm:mt-10">
      <Link href={editionHref(edition, `/category/${category.slug}`)} className="group mb-1 block border-b-2 border-brand pb-1.5">
        <h2 className="text-lg font-extrabold tracking-wide text-neutral-900 uppercase group-hover:text-brand sm:text-2xl">
          {pickBilingual(category.name, category.name_np, lang)}
        </h2>
      </Link>
      <SidebarArticleList articles={latest} lang={lang} edition={edition} />
    </section>
  );
}
