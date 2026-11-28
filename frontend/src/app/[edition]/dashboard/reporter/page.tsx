import Link from "next/link";
import { DeleteArticleButton } from "@/components/dashboard/DeleteArticleButton";
import { StatCard } from "@/components/dashboard/StatCard";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import { SubmitForReviewButton } from "@/components/dashboard/SubmitForReviewButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { ScopeBadge } from "@/components/news/ScopeBadge";
import { getMe } from "@/features/accounts/api";
import { isReviewerLevel } from "@/features/accounts/types";
import { getBreakingNews, getCategories, getMyArticles, getReviewQueue } from "@/features/news/api";
import { formatCount, formatRelativeTime, newsStatusLabel, pickBilingual, plural } from "@/lib/format";
import { editionHref, fromApiEdition, langForEdition, type Edition } from "@/lib/edition";
import { safely } from "@/lib/safe";
import { getStaffSession } from "@/lib/session";

export async function generateMetadata({ params }: { params: Promise<{ edition: Edition }> }) {
  const { edition } = await params;
  return { title: pickBilingual("Reporter dashboard", "रिपोर्टर ड्यासबोर्ड", langForEdition(edition)) };
}

export default async function ReporterDashboardPage({
  params,
  searchParams,
}: {
  params: Promise<{ edition: Edition }>;
  searchParams: Promise<{ category?: string; filter?: string }>;
}) {
  const { edition } = await params;
  const { category: categorySlug, filter } = await searchParams;
  const href = (path: string) => editionHref(edition, path);
  const lang = langForEdition(edition);
  const t = (en: string, np: string) => pickBilingual(en, np, lang);
  // Guard already happened in the shared dashboard layout — this only needs
  // the access token.
  const session = await getStaffSession(edition);
  if (!session.accessToken) return null;

  // A superadmin's own articles span both editions; this dashboard is one edition's.
  const [mine, categories, me, breakingBar] = await Promise.all([
    getMyArticles(session.accessToken),
    getCategories(edition),
    getMe(session.accessToken),
    safely(getBreakingNews(edition), null),
  ]);
  const myArticles = mine.results.filter((article) => fromApiEdition(article.edition) === edition);
  // A published breaking headline with no body yet (`excerpt` is cut from the
  // body, so it's empty until the details are written). While it's one of the
  // bar's 3 newest readers still see it; once a newer one pushes it off it is
  // hidden everywhere until its details are written (selectors.py).
  const onBar = new Set(breakingBar?.map((article) => article.id));
  // `breaking_at`, not `is_breaking`: one the superadmin took off the bar still
  // needs its details, and saving them is what takes a story off the bar.
  const needsDetails = (article: (typeof myArticles)[number]) =>
    Boolean(article.breaking_at) && article.status === "published" && !article.excerpt;
  // Without the bar (Django unreachable) we can't tell, so count none as pushed off.
  const isOffBar = (article: (typeof myArticles)[number]) => breakingBar !== null && !onBar.has(article.id);
  // Every published breaking headline still waiting for its details, on the
  // bar or not; the ones already pushed off are hidden from readers, so the
  // card calls those out separately.
  // Details already written and waiting on a reviewer aren't "left" to write.
  const detailsLeft = myArticles.filter((a) => needsDetails(a) && a.details_status !== "pending_review");
  const hiddenCount = detailsLeft.filter(isOffBar).length;
  const showDetailsLeft = filter === "details-left";
  // A reviewer's approve/publish buttons live on the district dashboard, not
  // here — point them at it whenever something is waiting on them.
  const isReviewer = isReviewerLevel(me.reporter_profile?.level) || me.role.name === "superadmin";
  const queue = isReviewer ? await safely(getReviewQueue(session.accessToken), null) : null;
  const waitingCount = queue ? queue.results.filter((article) => fromApiEdition(article.edition) === edition).length : 0;
  // A top-level category also matches articles filed under its subcategories.
  const selectedCategory = categories.find((c) => c.slug === categorySlug);
  const visibleArticles = showDetailsLeft
    ? detailsLeft
    : selectedCategory
      ? myArticles.filter((a) => a.category.id === selectedCategory.id || a.category.parent === selectedCategory.id)
      : myArticles;
  const chipClass = (active: boolean) =>
    `rounded-full border px-3 py-1 text-sm font-medium whitespace-nowrap transition-colors ${
      active
        ? "border-brand bg-brand text-white"
        : "border-neutral-200 text-neutral-600 hover:border-brand hover:text-brand dark:border-neutral-700 dark:text-neutral-300"
    }`;
  const draftCount = myArticles.filter((a) => a.status === "draft").length;
  const pendingCount = myArticles.filter((a) => a.status === "pending_review").length;
  const publishedCount = myArticles.filter((a) => a.status === "published").length;

  return (
    <div>
      {waitingCount > 0 && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 dark:border-amber-800 dark:bg-amber-950/40">
          <p className="text-sm font-medium text-amber-900 dark:text-amber-100">
            {t(
              `${waitingCount} ${plural(waitingCount, "submission is", "submissions are")} waiting for your review.`,
              `${formatCount(waitingCount, lang)} वटा समाचार तपाईंको समीक्षाको पर्खाइमा छन्।`,
            )}
          </p>
          <Link
            href={href("/dashboard/district-reporter")}
            className="rounded-md bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700"
          >
            {t("Review & publish →", "समीक्षा गरी प्रकाशित गर्नुहोस् →")}
          </Link>
        </div>
      )}

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label={t("Total articles", "जम्मा समाचार")} value={formatCount(myArticles.length, lang)} accent="brand" />
        <StatCard label={newsStatusLabel("draft", lang)} value={formatCount(draftCount, lang)} accent="neutral" />
        <StatCard label={newsStatusLabel("pending_review", lang)} value={formatCount(pendingCount, lang)} accent="amber" />
        <StatCard label={newsStatusLabel("published", lang)} value={formatCount(publishedCount, lang)} accent="emerald" />
        <StatCard
          label={t("Breaking — details left", "ताजा खबर — विवरण बाँकी")}
          value={formatCount(detailsLeft.length, lang)}
          accent={detailsLeft.length > 0 ? "red" : "neutral"}
          hint={
            hiddenCount > 0
              ? t(
                  `${hiddenCount} off the bar, hidden from readers — add details`,
                  `${formatCount(hiddenCount, lang)} वटा बारबाट हटे, पाठकले देख्दैनन् — विवरण थप्नुहोस्`,
                )
              : detailsLeft.length > 0
                ? t("On the breaking bar — add details", "ताजा खबर बारमा छ — विवरण थप्नुहोस्")
                : t("Nothing waiting", "केही बाँकी छैन")
          }
          href={showDetailsLeft ? href("/dashboard/reporter") : href("/dashboard/reporter?filter=details-left")}
          active={showDetailsLeft}
        />
      </div>

      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-bold text-neutral-950 dark:text-white">{t("Your articles", "तपाईंका समाचार")}</h2>
        <div className="flex gap-2">
          <Link
            href={href("/dashboard/reporter/breaking")}
            className="rounded-md border border-brand px-4 py-2 text-sm font-medium text-brand hover:bg-brand/10"
          >
            + {t("Breaking news", "ताजा खबर")}
          </Link>
          <Link href={href("/dashboard/reporter/new")} className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white">
            + {t("New article", "नयाँ समाचार")}
          </Link>
        </div>
      </div>

      {categories.length > 0 && (
        <nav aria-label={t("Filter by category", "विधा अनुसार छान्नुहोस्")} className="mb-4 flex flex-wrap gap-2">
          <Link href={href("/dashboard/reporter")} className={chipClass(!selectedCategory && !showDetailsLeft)}>
            {t("All", "सबै")}
          </Link>
          {categories.map((c) => (
            <Link
              key={c.id}
              href={href(`/dashboard/reporter?category=${c.slug}`)}
              className={chipClass(!showDetailsLeft && selectedCategory?.id === c.id)}
            >
              {pickBilingual(c.name, c.name_np, lang)}
            </Link>
          ))}
        </nav>
      )}

      {myArticles.length === 0 ? (
        <EmptyState
          title={t("You haven't written any articles yet", "तपाईंले अहिलेसम्म कुनै समाचार लेख्नुभएको छैन")}
          description={t("Create your first one to get started.", "सुरु गर्न आफ्नो पहिलो समाचार लेख्नुहोस्।")}
        />
      ) : visibleArticles.length === 0 && showDetailsLeft ? (
        <EmptyState
          title={t("No breaking details left", "ताजा खबरको कुनै विवरण बाँकी छैन")}
          description={t(
            "Every breaking headline you published has its details written.",
            "तपाईंले प्रकाशित गरेका सबै ताजा खबरको विवरण लेखिसकिएको छ।",
          )}
        />
      ) : visibleArticles.length === 0 ? (
        <EmptyState
          title={t("No articles in this category", "यस विधामा कुनै समाचार छैन")}
          description={t("Pick another category or write one here.", "अर्को विधा छान्नुहोस् वा यहीँ नयाँ समाचार लेख्नुहोस्।")}
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-left text-xs font-semibold tracking-wide text-neutral-500 uppercase dark:border-neutral-800">
                <th className="px-4 py-3">{t("Title", "शीर्षक")}</th>
                <th className="px-4 py-3">{t("Category", "विधा")}</th>
                <th className="px-4 py-3">{t("Scope", "दायरा")}</th>
                <th className="px-4 py-3">{t("Status", "स्थिति")}</th>
                <th className="px-4 py-3">{t("Published", "प्रकाशित")}</th>
                <th className="px-4 py-3 text-right">{t("Actions", "कार्य")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-900">
              {visibleArticles.map((article) => (
                <tr key={article.id} className="align-top">
                  <td className="max-w-xs px-4 py-3">
                    <p className="truncate font-semibold text-neutral-900 dark:text-neutral-100">{article.title}</p>
                    {article.is_banner && (
                      <p className="mt-1 text-xs font-semibold">
                        <span className="rounded bg-sky-600 px-1.5 py-0.5 text-white uppercase">{t("Banner", "ब्यानर")}</span>
                      </p>
                    )}
                    {article.is_breaking && (
                      <p className="mt-1 flex flex-wrap gap-1.5 text-xs font-semibold">
                        <span className="rounded bg-brand px-1.5 py-0.5 text-white uppercase">{t("Breaking", "ताजा खबर")}</span>
                        {article.details_status === "pending_review" ? (
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                            {t("Details waiting for review", "विवरण समीक्षाको पर्खाइमा")}
                          </span>
                        ) : article.details_status === "rejected" ? (
                          <span className="rounded bg-red-100 px-1.5 py-0.5 text-red-800 dark:bg-red-950/40 dark:text-red-200">
                            {t("Details rejected — rewrite them", "विवरण अस्वीकृत — फेरि लेख्नुहोस्")}
                          </span>
                        ) : (
                          needsDetails(article) &&
                          (isOffBar(article) ? (
                            <span className="rounded bg-red-100 px-1.5 py-0.5 text-red-800 dark:bg-red-950/40 dark:text-red-200">
                              {t("Off the bar — hidden until you add details", "बारबाट हट्यो — विवरण नथपेसम्म लुकेको छ")}
                            </span>
                          ) : (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                              {t("Needs details — not in its category yet", "विवरण चाहिन्छ — अझै विधामा देखिएको छैन")}
                            </span>
                          ))
                        )}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-neutral-600 dark:text-neutral-300">
                    {pickBilingual(article.category.name, article.category.name_np, lang)}
                  </td>
                  <td className="px-4 py-3">
                    <ScopeBadge scope={article.scope_level} lang={lang} />
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={article.status} lang={lang} />
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-neutral-500">{formatRelativeTime(article.published_at, lang)}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end whitespace-nowrap">
                      <div className="inline-flex items-center divide-x divide-neutral-200 overflow-hidden rounded-md border border-neutral-200 shadow-sm dark:divide-neutral-700 dark:border-neutral-700">
                        {/* A breaking headline still waiting for its details: straight
                            to the edit form's Body box (focused there — see NewsForm). */}
                        {needsDetails(article) && article.details_status !== "pending_review" && (
                          <Link
                            href={href(`/dashboard/reporter/${article.slug}/edit#details`)}
                            className="bg-brand px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand/90"
                          >
                            {article.details_status === "rejected"
                              ? t("Rewrite details", "विवरण फेरि लेख्नुहोस्")
                              : t("Write details", "विवरण लेख्नुहोस्")}
                          </Link>
                        )}
                        <Link
                          href={href(`/news/${article.slug}`)}
                          className="bg-neutral-50 px-4 py-2 text-sm font-medium text-neutral-600 transition-colors hover:bg-neutral-100 dark:bg-neutral-800/60 dark:text-neutral-300 dark:hover:bg-neutral-800"
                        >
                          {t("View", "हेर्नुहोस्")}
                        </Link>
                        <Link
                          href={href(`/dashboard/reporter/${article.slug}/edit`)}
                          className="bg-brand/10 px-4 py-2 text-sm font-medium text-brand transition-colors hover:bg-brand/15 dark:bg-brand/15 dark:hover:bg-brand/20"
                        >
                          {t("Edit", "सम्पादन")}
                        </Link>
                        {article.status === "draft" && <SubmitForReviewButton slug={article.slug} edition={edition} />}
                        <DeleteArticleButton slug={article.slug} edition={edition} scope={session.scope} lang={lang} />
                      </div>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
