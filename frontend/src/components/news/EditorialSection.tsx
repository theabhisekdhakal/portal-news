import { getCategories, getNewsFeed } from '@/features/news/api';
import { sortByLatest } from '@/features/news/client-ranking';
import type { NewsListItem } from '@/features/news/types';
import { pickBilingual, type Lang } from '@/lib/format';
import type { Edition } from '@/lib/edition';
import { safely } from '@/lib/safe';
import type { Paginated } from '@/types/api';
import { NewsBannerCard } from './NewsBannerCard';
import { SidebarArticleList } from './SidebarArticleList';

const EMPTY_FEED: Paginated<NewsListItem> = { count: 0, next: null, previous: null, results: [] };
const MAX_PIECES = 6;
const MAX_BANNER_PIECES = 1;
const EDITORIAL_LIFETIME_MS = 3 * 24 * 60 * 60 * 1000;

/** Titles are often written "Editorial: <headline>" — the section already says
 * it's an editorial, so drop that prefix from the displayed headline. */
function stripPrefix(title: string): string {
  return title.replace(/^\s*(editorial|सम्पादकीय)\s*[:：-]\s*/i, '');
}

/** Published within the last EDITORIAL_LIFETIME_MS — evaluated per request
 * (this only ever runs on the server), so an editorial drops off on its own. */
function isCurrent(article: NewsListItem): boolean {
  if (!article.published_at) return false;
  return Date.now() - new Date(article.published_at).getTime() <= EDITORIAL_LIFETIME_MS;
}

/**
 * "Editorial" section — the outlet's own staff-written pieces, grouped under
 * a top-level "Editorial" category (same no-new-content-type approach as
 * OpinionSection). Unlike Opinion/Blog, an editorial is only meant to stay
 * current for about 3 days, so pieces older than that are filtered out here
 * rather than relying on the backend to expire them. Renders nothing once the
 * category has no piece published in the last 3 days.
 *
 * `variant="banner"` renders one full-width banner card (same look as the
 * BannerCarousel cards) with an "Editorial" tag at its top center (used between the
 * homepage's BreakingNewsBar and BannerCarousel); the default `"sidebar"` keeps the narrow
 * stacked list used on article/category page sidebars.
 *
 * On a category/article page, pass `search` (the current category's name) to
 * narrow this to editorials that actually mention it, instead of always
 * showing the same generic latest pieces regardless of what's being read.
 */
export async function EditorialSection({
  lang = 'en',
  edition,
  search,
  variant = 'sidebar',
}: {
  lang?: Lang;
  edition: Edition;
  search?: string;
  variant?: 'sidebar' | 'banner';
}) {
  const categories = await safely(getCategories(edition), []);
  const editorial = categories.find((c) => c.slug === 'editorial');
  if (!editorial) return null;

  const loadCurrent = async (query?: string) => {
    const feed = await safely(getNewsFeed({ edition, category: editorial.id, page_size: 20, search: query }), EMPTY_FEED);
    return feed.results.filter(isCurrent);
  };

  let current = await loadCurrent(search);
  // Nothing mentions the current topic — fall back to the latest editorials so the section is never empty.
  if (search && current.length === 0) current = await loadCurrent();
  const pieces = sortByLatest(current)
    .slice(0, variant === 'banner' ? MAX_BANNER_PIECES : MAX_PIECES)
    .map((a) => ({ ...a, title: stripPrefix(a.title), title_np: stripPrefix(a.title_np) }));
  if (pieces.length === 0) return null;

  if (variant === 'banner') {
    return (
      <section className="mb-16 flex w-full flex-col gap-16">
        {pieces.map((article) => (
          <NewsBannerCard key={article.id} article={article} lang={lang} edition={edition} label={pickBilingual('Editorial', 'सम्पादकीय', lang)} />
        ))}
      </section>
    );
  }

  return (
    <section className="mt-8">
      <h2 className="border-b-2 border-brand pb-1.5 text-xl font-extrabold tracking-wide text-neutral-900 uppercase sm:text-2xl">
        {pickBilingual('Editorial', 'सम्पादकीय', lang)}
      </h2>
      <SidebarArticleList articles={pieces} lang={lang} edition={edition} />
    </section>
  );
}
