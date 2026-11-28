import { apiFetch, toRequestBody } from '@/lib/api-client';
import { toApiEdition, type ApiEdition, type Edition } from '@/lib/edition';
import type { Paginated } from '@/types/api';
import type {
  Comment,
  Category,
  CategoryTree,
  CategoryWritePayload,
  NewsDetail,
  NewsListItem,
  NewsStatus,
  NewsWritePayload,
  ReviewDecision,
  ScopeLevel,
} from './types';

/** Dashboard tables show one page and count/filter it in the page itself —
 * this is the largest page the backend serves (`StandardPagination.max_page_size`). */
const DASHBOARD_PAGE_SIZE = 100;

export interface NewsFeedParams {
  /** Every edition only ever shows its own content — see backend
   * `news/views.py::NewsViewSet.list` (400s without this). */
  edition: Edition;
  /** Reader's ward id — drives the location-ranked feed. Omit for the anonymous/national feed. */
  ward?: number;
  category?: number;
  scope_level?: ScopeLevel;
  search?: string;
  page?: number;
  page_size?: number;
  accessToken?: string;
}

function publishedAtMs(article: NewsListItem): number {
  return article.published_at ? new Date(article.published_at).getTime() : 0;
}

/** The location-ranked feed: GET /news/?ward=<id> — see backend/news/selectors.py. */
export function getNewsFeed({ edition, accessToken, ...filters }: NewsFeedParams) {
  return apiFetch<Paginated<NewsListItem>>('news/', {
    searchParams: { edition: toApiEdition(edition), ...filters },
    accessToken,
    next: { revalidate: 60 }, // homepage/feed — short TTL, see backend ARCHITECTURE.md §9
  });
}

/** GET /news/breaking/ — the edition's breaking bar: its 3 newest breaking
 * headlines, newest first, the same for every reader (not paginated). A
 * story pushed off the bar rejoins `getNewsFeed` once it has a body. */
export function getBreakingNews(edition: Edition) {
  return apiFetch<NewsListItem[]>('news/breaking/', {
    searchParams: { edition: toApiEdition(edition) },
    next: { revalidate: 60 },
  });
}

/** GET /news/followed/?slugs= — the stories a reader follows (published only,
 * headline-only breaking ones included; an empty `excerpt` means the details
 * aren't out yet). Doesn't count as a view, unlike `getNewsBySlug`. */
export function getFollowedStories(edition: Edition, slugs: string[]) {
  return apiFetch<NewsListItem[]>('news/followed/', {
    searchParams: { edition: toApiEdition(edition), slugs: slugs.join(',') },
    next: { revalidate: 60 },
  });
}

/** GET /news/banner/ — the edition's homepage banner: its 3 newest banner
 * stories from any category, newest first (not paginated). While a story is
 * on the banner `getNewsFeed` leaves it out; pushed off, it rejoins its category. */
export function getBannerNews(edition: Edition) {
  return apiFetch<NewsListItem[]>('news/banner/', {
    searchParams: { edition: toApiEdition(edition) },
    next: { revalidate: 60 },
  });
}

/**
 * Published stories the public API lists for an edition, newest first — for
 * the sitemaps and RSS feeds. That is the anonymous feed (`getNewsFeed` with
 * no ward: national and international stories) paged through up to
 * `maxPages` x 100, plus whatever is on the banner and breaking bar right now,
 * which the feed leaves out. Ward/district/province stories only appear in a
 * ward-ranked feed, so they aren't reachable here until Django offers an
 * unranked list of every published story.
 */
export async function getPublicArticles(edition: Edition, maxPages: number): Promise<NewsListItem[]> {
  const pinned = await Promise.all([getBannerNews(edition), getBreakingNews(edition)]);
  const byId = new Map<number, NewsListItem>();
  for (const item of pinned.flat()) byId.set(item.id, item);

  for (let page = 1; page <= maxPages; page++) {
    const feed = await getNewsFeed({ edition, page, page_size: 100 });
    for (const item of feed.results) byId.set(item.id, item);
    if (!feed.next) break;
  }
  return [...byId.values()].sort((a, b) => publishedAtMs(b) - publishedAtMs(a));
}

/**
 * Published posts about a festival/event: one `search` per name (the backend matches
 * title/body in both languages and tag names), merged newest-first with duplicates
 * removed. Powers the "News about this day" section on /calendar/[bsDate].
 */
export async function getNewsForEvent(terms: string[], params: Pick<NewsFeedParams, 'edition' | 'ward' | 'accessToken'>, limit = 6) {
  const feeds = await Promise.all(terms.map((search) => getNewsFeed({ ...params, search, page_size: limit })));
  const byId = new Map<number, NewsListItem>();
  for (const item of feeds.flatMap((feed) => feed.results)) byId.set(item.id, item);
  return [...byId.values()].sort((a, b) => publishedAtMs(b) - publishedAtMs(a)).slice(0, limit);
}

/** A slug is only unique within its edition, so every single-article call
 * carries `?edition=`. Pass the reader's `accessToken` so a reporter can
 * preview their own unpublished article. Never cached: Django counts a view
 * on every retrieve, so a cached copy would freeze the count shown and only
 * count one visit per cache lifetime. */
export function getNewsBySlug(slug: string, edition: Edition, accessToken?: string) {
  return apiFetch<NewsDetail>(`news/${slug}/`, {
    searchParams: { edition: toApiEdition(edition) },
    accessToken,
    cache: 'no-store',
  });
}

/** Same article, never cached — the editor must always open on what was last saved. */
export function getNewsForEditing(slug: string, edition: Edition, accessToken: string) {
  return apiFetch<NewsDetail>(`news/${slug}/`, {
    searchParams: { edition: toApiEdition(edition) },
    accessToken,
    cache: 'no-store',
  });
}

/** GET /news/mine/ — the calling reporter's own articles, in every status. */
export function getMyArticles(accessToken: string) {
  return apiFetch<Paginated<NewsListItem>>('news/mine/', {
    searchParams: { page_size: DASHBOARD_PAGE_SIZE },
    accessToken,
    cache: 'no-store',
  });
}

/** GET /news/all/ — superadmin's full article overview: every status, every
 * author, both editions unless narrowed. */
export function listAllArticles(
  accessToken: string,
  filters: { edition?: Edition; status?: NewsStatus; category?: number } = {},
) {
  return apiFetch<Paginated<NewsListItem>>('news/all/', {
    searchParams: {
      edition: filters.edition && toApiEdition(filters.edition),
      status: filters.status,
      category: filters.category,
      page_size: DASHBOARD_PAGE_SIZE,
    },
    accessToken,
    cache: 'no-store',
  });
}

/** How many articles `listAllArticles` would return for these filters —
 * fetches a single row and reads the paginated `count`. */
export async function countAllArticles(
  accessToken: string,
  filters: { status?: NewsStatus; category?: number } = {},
) {
  const page = await apiFetch<Paginated<NewsListItem>>('news/all/', {
    searchParams: { status: filters.status, category: filters.category, page_size: 1 },
    accessToken,
    cache: 'no-store',
  });
  return page.count;
}

/** Cache tag for every category read — the superadmin's category actions expire it. */
export const CATEGORIES_TAG = 'categories';

export function getCategories(edition: Edition) {
  return apiFetch<CategoryTree[]>('categories/', {
    searchParams: { edition: toApiEdition(edition) },
    next: { revalidate: 3600, tags: [CATEGORIES_TAG] },
  });
}

/** POST /categories/ — superadmin only. */
export function createCategory(payload: CategoryWritePayload, accessToken: string) {
  return apiFetch<Category>('categories/', { method: 'POST', body: payload, accessToken, cache: 'no-store' });
}

/** PATCH /categories/{id}/ — superadmin only. `?edition=` scopes the lookup. */
export function updateCategory(id: number, payload: Partial<CategoryWritePayload>, accessToken: string) {
  return apiFetch<Category>(`categories/${id}/`, {
    method: 'PATCH',
    searchParams: { edition: payload.edition },
    body: payload,
    accessToken,
    cache: 'no-store',
  });
}

/** DELETE /categories/{id}/ — superadmin only; Django refuses while it still has articles. */
export function deleteCategory(id: number, edition: ApiEdition, accessToken: string) {
  return apiFetch<void>(`categories/${id}/`, {
    method: 'DELETE',
    searchParams: { edition },
    accessToken,
    cache: 'no-store',
  });
}

/** Approved comments only — a new comment stays `pending` (and out of this
 * list) until a superadmin approves it. */
export function getComments(slug: string, edition: Edition) {
  return apiFetch<Paginated<Comment>>(`news/${slug}/comments/`, {
    searchParams: { edition: toApiEdition(edition) },
    cache: 'no-store',
  });
}

export function postComment(slug: string, edition: Edition, body: string, accessToken: string) {
  return apiFetch<Comment>(`news/${slug}/comments/`, {
    method: 'POST',
    searchParams: { edition: toApiEdition(edition) },
    body: { body },
    accessToken,
    cache: 'no-store',
  });
}

/** POST /news/ — reporter/superadmin only (backend `IsReporterOrReadOnly`). */
export function createNews(payload: NewsWritePayload, accessToken: string) {
  return apiFetch<NewsDetail>('news/', {
    method: 'POST',
    body: toRequestBody(payload),
    accessToken,
    cache: 'no-store',
  });
}

/** PATCH /news/{slug}/ — backend `IsOwnerOrReadOnly` restricts this to the article's author (or a superadmin). */
export function updateNews(slug: string, edition: Edition, payload: Partial<Omit<NewsWritePayload, 'edition'>>, accessToken: string) {
  return apiFetch<NewsDetail>(`news/${slug}/`, {
    method: 'PATCH',
    searchParams: { edition: toApiEdition(edition) },
    body: toRequestBody(payload),
    accessToken,
    cache: 'no-store',
  });
}

export function deleteNews(slug: string, edition: Edition, accessToken: string) {
  return apiFetch<void>(`news/${slug}/`, {
    method: 'DELETE',
    searchParams: { edition: toApiEdition(edition) },
    accessToken,
    cache: 'no-store',
  });
}

/** GET /comments/ — superadmin moderation queue: every comment, every status. */
export function listAllComments(accessToken: string) {
  return apiFetch<Paginated<Comment>>('comments/', {
    searchParams: { page_size: DASHBOARD_PAGE_SIZE },
    accessToken,
    cache: 'no-store',
  });
}

export function moderateComment(id: number, status: 'approved' | 'rejected', accessToken: string) {
  return apiFetch<Comment>(`comments/${id}/`, {
    method: 'PATCH',
    body: { status },
    accessToken,
    cache: 'no-store',
  });
}

/**
 * GET /news/review-queue/ — `pending_review` articles waiting on the caller.
 * Django scopes it (backend/news/selectors.py::review_queue): a district
 * reporter gets their own edition's submissions from their own district, a
 * superadmin gets everything.
 */
export function getReviewQueue(accessToken: string) {
  return apiFetch<Paginated<NewsListItem>>('news/review-queue/', {
    searchParams: { page_size: DASHBOARD_PAGE_SIZE },
    accessToken,
    cache: 'no-store',
  });
}

/** POST /news/{slug}/review/ — approve (publish) or reject a submission, with
 * an optional note shown back to its reporter. */
export function reviewArticle(slug: string, edition: Edition, decision: ReviewDecision, note: string, accessToken: string) {
  return apiFetch<NewsDetail>(`news/${slug}/review/`, {
    method: 'POST',
    searchParams: { edition: toApiEdition(edition) },
    body: { decision, note },
    accessToken,
    cache: 'no-store',
  });
}
