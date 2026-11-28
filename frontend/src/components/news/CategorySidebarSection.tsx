import Link from 'next/link';
import { getNewsFeed } from '@/features/news/api';
import { sortByLatest } from '@/features/news/client-ranking';
import type { Category, CategoryTree, NewsListItem, ScopeLevel } from '@/features/news/types';
import { pickBilingual, type Lang } from '@/lib/format';
import { editionHref, type Edition } from '@/lib/edition';
import { safely } from '@/lib/safe';
import type { Paginated } from '@/types/api';
import { HeadlineItem } from './HeadlineItem';

const EMPTY_FEED: Paginated<NewsListItem> = { count: 0, next: null, previous: null, results: [] };
const MAX_PIECES = 5;

/** Compact right-sidebar block listing the latest stories of one category
 * (e.g. Society, Business). Used on the Blog page, where the main column is
 * already all blog posts, so the sidebar points readers at other sections.
 *
 * `scope` narrows it to one geographic scope (e.g. 'international' for world
 * business news). */
export async function CategorySidebarSection({
  category,
  lang = 'en',
  edition,
  scope,
}: {
  category: Category | CategoryTree;
  lang?: Lang;
  edition: Edition;
  scope?: ScopeLevel;
}) {
  const feed = await safely(
    getNewsFeed({ edition, category: category.id, scope_level: scope, page_size: MAX_PIECES }),
    EMPTY_FEED,
  );
  const latest = sortByLatest(feed.results).slice(0, MAX_PIECES);
  if (latest.length === 0) return null;

  return (
    <section className="mt-8">
      <Link href={editionHref(edition, `/category/${category.slug}`)} className="group mb-1 block border-b-2 border-brand pb-1.5">
        <h2 className="text-xl font-extrabold tracking-wide text-neutral-900 uppercase group-hover:text-brand sm:text-2xl">
          {pickBilingual(category.name, category.name_np, lang)}
        </h2>
      </Link>
      <ul className="divide-y divide-neutral-200">
        {latest.map((article) => (
          <HeadlineItem key={article.id} article={article} lang={lang} edition={edition} />
        ))}
      </ul>
    </section>
  );
}
