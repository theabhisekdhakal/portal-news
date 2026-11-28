import Link from "next/link";
import { DeleteArticleButton } from "@/components/dashboard/DeleteArticleButton";
import { ScopeBadge } from "@/components/news/ScopeBadge";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { removeFromBannerAction, removeFromBreakingAction } from "@/features/news/actions";
import { countAllArticles, listAllArticles } from "@/features/news/api";
import type { NewsStatus } from "@/features/news/types";
import { EDITIONS, editionHref, fromApiEdition } from "@/lib/edition";
import { formatRelativeTime } from "@/lib/format";
import { getSession } from "@/lib/session";

export const metadata = { title: "All articles" };

const TABS: { value: NewsStatus | undefined; label: string }[] = [
  { value: undefined, label: "All" },
  { value: "pending_review", label: "Pending review" },
  { value: "draft", label: "Draft" },
  { value: "published", label: "Published" },
  { value: "rejected", label: "Rejected" },
  { value: "archived", label: "Archived" },
];

export default async function SuperadminNewsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: NewsStatus; category?: string }>;
}) {
  const { status, category: categoryParam } = await searchParams;
  const categoryId = Number(categoryParam) || undefined;
  const session = await getSession('admin');
  if (!session.accessToken) return null;
  // Filter on the server: filtering a fetched page here would miss every
  // matching article beyond it, and miscount the tabs.
  const [feed, counts] = await Promise.all([
    listAllArticles(session.accessToken, { category: categoryId, status }),
    Promise.all(TABS.map((tab) => countAllArticles(session.accessToken!, { category: categoryId, status: tab.value }))),
  ]);
  const articles = feed.results;
  // `excerpt` is cut from the body, so it's empty until the details are written.
  const needsDetails = (article: (typeof articles)[number]) =>
    Boolean(article.breaking_at) && article.status === "published" && !article.excerpt && !article.excerpt_np;
  // Picked from the sidebar's category list (SuperadminNav) — every row then
  // shares it, so the first one names it for the heading.
  const categoryName = categoryId ? feed.results[0]?.category.name : undefined;
  const tabHref = (tabStatus?: NewsStatus) => {
    const params = new URLSearchParams();
    if (categoryId) params.set("category", String(categoryId));
    if (tabStatus) params.set("status", tabStatus);
    const query = params.toString();
    return query ? `/dashboard/superadmin/news?${query}` : "/dashboard/superadmin/news";
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-bold text-neutral-950 dark:text-white">
            {categoryId ? `${categoryName ?? "Category"} articles` : "All articles"}
          </h1>
          {categoryId && (
            <Link
              href="/dashboard/superadmin/news"
              className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-medium text-neutral-600 hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-300"
            >
              Clear category ✕
            </Link>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm text-neutral-500">
            {articles.length} of {feed.count}
          </p>
          {/* A superadmin's article is credited to the site (logo + publish
              date/time) instead of a reporter byline — see news/[slug]/page.tsx. */}
          {EDITIONS.map((edition) => (
            <Link
              key={edition}
              href={editionHref(edition, "/dashboard/reporter/new")}
              className="rounded-md bg-brand px-3 py-1.5 text-sm font-medium text-white hover:opacity-90"
            >
              + Write article ({edition === "np" ? "Nepali" : "English"})
            </Link>
          ))}
          {/* Headline-only story straight onto the breaking bar, no review step. */}
          {EDITIONS.map((edition) => (
            <Link
              key={`breaking-${edition}`}
              href={editionHref(edition, "/dashboard/reporter/breaking")}
              className="rounded-md border border-brand px-3 py-1.5 text-sm font-medium text-brand hover:bg-brand/10"
            >
              ⚡ Breaking news ({edition === "np" ? "Nepali" : "English"})
            </Link>
          ))}
        </div>
      </div>

      <div className="mb-6 flex flex-wrap gap-2 text-sm">
        {TABS.map((tab, i) => {
          const count = counts[i];
          return (
            <a
              key={tab.label}
              href={tabHref(tab.value)}
              className={`flex items-center gap-1.5 rounded-full px-3 py-2 font-medium ${
                status === tab.value
                  ? "bg-brand text-white"
                  : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200 dark:bg-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800"
              }`}
            >
              {tab.label}
              <span className={status === tab.value ? "text-white/80" : "text-neutral-400"}>{count}</span>
            </a>
          );
        })}
      </div>

      {articles.length === 0 ? (
        <EmptyState title="No articles here" />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-left text-xs font-semibold tracking-wide text-neutral-500 uppercase dark:border-neutral-800">
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Edition</th>
                <th className="px-4 py-3">Author</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Scope</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Published</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-900">
              {articles.map((article) => {
                const edition = fromApiEdition(article.edition);
                return (
                <tr key={article.id} className="align-top">
                  <td className="max-w-xs px-4 py-3">
                    <p className="truncate font-semibold text-neutral-900 dark:text-neutral-100">{article.title}</p>
                    <p className="mt-0.5 truncate text-xs text-neutral-500">{article.excerpt}</p>
                    {(article.is_breaking || article.is_emergency || article.is_banner) && (
                      <p className="mt-1 flex flex-wrap gap-1.5 text-xs font-semibold uppercase">
                        {article.is_breaking && <span className="rounded bg-brand px-1.5 py-0.5 text-white">Breaking</span>}
                        {article.is_banner && <span className="rounded bg-sky-600 px-1.5 py-0.5 text-white">Banner</span>}
                        {article.is_emergency && <span className="rounded bg-red-600 px-1.5 py-0.5 text-white">Emergency</span>}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-neutral-600 uppercase dark:text-neutral-300">{edition}</td>
                  <td className="px-4 py-3 whitespace-nowrap text-neutral-600 dark:text-neutral-300">{article.author.full_name}</td>
                  <td className="px-4 py-3 whitespace-nowrap text-neutral-600 dark:text-neutral-300">{article.category.name}</td>
                  <td className="px-4 py-3">
                    <ScopeBadge scope={article.scope_level} />
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={article.status} />
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-neutral-500">{formatRelativeTime(article.published_at)}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end whitespace-nowrap">
                      <div className="inline-flex items-center divide-x divide-neutral-200 overflow-hidden rounded-md border border-neutral-200 shadow-sm dark:divide-neutral-700 dark:border-neutral-700">
                        {/* A breaking headline still without its details (on the bar
                            or taken off it). Saving them takes it off the bar, so
                            the row is back to View / Edit / Delete. */}
                        {needsDetails(article) && (
                          <Link
                            href={editionHref(edition, `/dashboard/reporter/${article.slug}/edit#details`)}
                            className="bg-brand px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand/90"
                          >
                            Write details
                          </Link>
                        )}
                        <Link
                          href={editionHref(edition, `/news/${article.slug}`)}
                          className="bg-neutral-50 px-4 py-2 text-sm font-medium text-neutral-600 transition-colors hover:bg-neutral-100 dark:bg-neutral-800/60 dark:text-neutral-300 dark:hover:bg-neutral-800"
                        >
                          View
                        </Link>
                        {article.status === "pending_review" && (
                          <Link
                            href={`/dashboard/superadmin/review/${edition}/${article.slug}`}
                            className="bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-700 transition-colors hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-950/60"
                          >
                            Review
                          </Link>
                        )}
                        <Link
                          href={editionHref(edition, `/dashboard/reporter/${article.slug}/edit`)}
                          className="bg-brand/10 px-4 py-2 text-sm font-medium text-brand transition-colors hover:bg-brand/15 dark:bg-brand/15 dark:hover:bg-brand/20"
                        >
                          Edit
                        </Link>
                        {article.is_breaking && article.status === "published" && (
                          <form action={removeFromBreakingAction.bind(null, edition, article.slug)}>
                            <button
                              type="submit"
                              className="bg-amber-50 px-4 py-2 text-sm font-medium text-amber-800 transition-colors hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-200 dark:hover:bg-amber-950/60"
                            >
                              Remove from bar
                            </button>
                          </form>
                        )}
                        {article.is_banner && article.status === "published" && (
                          <form action={removeFromBannerAction.bind(null, edition, article.slug)}>
                            <button
                              type="submit"
                              className="bg-amber-50 px-4 py-2 text-sm font-medium text-amber-800 transition-colors hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-200 dark:hover:bg-amber-950/60"
                            >
                              Remove from banner
                            </button>
                          </form>
                        )}
                        <DeleteArticleButton slug={article.slug} edition={edition} scope="admin" />
                      </div>
                    </div>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
