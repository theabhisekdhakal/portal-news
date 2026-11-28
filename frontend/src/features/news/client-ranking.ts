import type { CategoryTree, NewsListItem } from './types';

/** Editorial priority for the homepage's category rows — no "priority"/"order"
 * field on the backend's Category model yet, so this is a fixed, hand-picked
 * ordering (most newsworthy first, Hamropatro-style: national affairs, then
 * world, then the rest). Any category not listed here keeps its relative
 * order and sorts after everything that is. */
const CATEGORY_PRIORITY = [
  'politics',
  'national',
  'business',
  'society',
  'technology',
  'world',
  'sports',
  'entertainment',
];

/** No dedicated "trending" endpoint on the backend yet — ranks a feed page by
 * view count client-side. Swap for a real `?ordering=-views` query once
 * news/views.py supports it. */
export function rankByViews(items: NewsListItem[]): NewsListItem[] {
  return [...items].sort((a, b) => b.views - a.views);
}

/** No `?ordering=-published_at` on the backend yet — ranks a feed page by
 * recency client-side (category rows, related news). The breaking bar and
 * the homepage banner have their own endpoints, `getBreakingNews` and `getBannerNews`. */
export function sortByLatest(items: NewsListItem[]): NewsListItem[] {
  return [...items].sort((a, b) => {
    const at = a.published_at ? new Date(a.published_at).getTime() : 0;
    const bt = b.published_at ? new Date(b.published_at).getTime() : 0;
    return bt - at;
  });
}

/** No personalization/recommendation engine on the backend yet — picks the
 * top story from each category out of a feed page, so the list is at least
 * diverse rather than a single-category dump. Replace with a real
 * `/news/recommended/` call once the backend has reading-history data to work from. */
export function pickOnePerCategory(items: NewsListItem[]): NewsListItem[] {
  const seen = new Set<number>();
  const picked: NewsListItem[] = [];
  for (const item of items) {
    if (seen.has(item.category.id)) continue;
    seen.add(item.category.id);
    picked.push(item);
  }
  return picked;
}

/** Orders the homepage's category rows by CATEGORY_PRIORITY, most important
 * first. Stable sort — ties (including categories missing from the list)
 * keep their original relative order. */
export function sortCategoriesByPriority<T extends Pick<CategoryTree, 'slug'>>(categories: T[]): T[] {
  const rank = (slug: string) => {
    const i = CATEGORY_PRIORITY.indexOf(slug);
    return i === -1 ? CATEGORY_PRIORITY.length : i;
  };
  return [...categories].sort((a, b) => rank(a.slug) - rank(b.slug));
}
