import Link from "next/link";
import { redirect } from "next/navigation";
import { BreakdownBar } from "@/components/dashboard/BreakdownBar";
import { ReviewQueueRow } from "@/components/dashboard/ReviewQueueRow";
import { StatCard } from "@/components/dashboard/StatCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { getMe } from "@/features/accounts/api";
import { isReviewerLevel } from "@/features/accounts/types";
import { reviewArticleAction } from "@/features/news/actions";
import { getMyArticles, getReviewQueue } from "@/features/news/api";
import type { NewsStatus, ScopeLevel } from "@/features/news/types";
import { editionHref, fromApiEdition, langForEdition, type Edition } from "@/lib/edition";
import { authorDisplayName, formatCount, newsStatusLabel, pickBilingual, plural, scopeLabel } from "@/lib/format";
import { getStaffSession } from "@/lib/session";

export async function generateMetadata({ params }: { params: Promise<{ edition: Edition }> }) {
  const { edition } = await params;
  return { title: pickBilingual("District dashboard", "जिल्ला ड्यासबोर्ड", langForEdition(edition)) };
}

// Same colors ScopeBadge/StatusBadge already use for these categories
// elsewhere in the dashboard, so a scope or status reads the same everywhere.
const SCOPE_COLOR: Record<ScopeLevel, string> = {
  ward: "bg-emerald-500",
  district: "bg-teal-500",
  province: "bg-sky-500",
  national: "bg-indigo-500",
  international: "bg-slate-400",
};

const STATUS_COLOR: Record<NewsStatus, string> = {
  draft: "bg-neutral-400",
  pending_review: "bg-amber-400",
  published: "bg-emerald-500",
  rejected: "bg-red-400",
  archived: "bg-slate-400",
};

const PANEL_CLASS = "rounded-lg border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950";
const PANEL_TITLE_CLASS = "mb-3 text-sm font-semibold tracking-wide text-neutral-500 uppercase";
/** Reporters shown in the "by reporter" panel before the rest are left to the queue itself. */
const TOP_REPORTERS = 5;

/** `Map.groupBy` without it — that's Node 21+, and the production image runs
 * Node 20 (Dockerfile), where calling it crashes this page. */
function groupBy<T, K>(items: T[], key: (item: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const item of items) {
    const k = key(item);
    const group = groups.get(k);
    if (group) group.push(item);
    else groups.set(k, [item]);
  }
  return groups;
}

export default async function DistrictReporterDashboardPage({ params }: { params: Promise<{ edition: Edition }> }) {
  const { edition } = await params;
  const href = (path: string) => editionHref(edition, path);
  const lang = langForEdition(edition);
  const t = (en: string, np: string) => pickBilingual(en, np, lang);
  // Role guard already happened in the shared dashboard layout; this page
  // still needs its own "is this specifically a district reporter" check —
  // not every reporter is one.
  const session = await getStaffSession(edition);
  if (!session.accessToken) return null;

  const me = await getMe(session.accessToken);
  const isDistrictReporter = isReviewerLevel(me.reporter_profile?.level) || me.role.name === "superadmin";
  if (!isDistrictReporter) redirect(href("/dashboard/reporter"));

  // Django scopes the queue to the caller (their edition and district — see
  // features/news/api.ts#getReviewQueue); a superadmin gets both editions'
  // submissions (and their own articles span both too), so narrow each to
  // the edition this dashboard is for.
  const [queue, mine] = await Promise.all([getReviewQueue(session.accessToken), getMyArticles(session.accessToken)]);
  const pending = queue.results.filter((article) => fromApiEdition(article.edition) === edition);
  const myArticles = mine.results.filter((article) => fromApiEdition(article.edition) === edition);

  const byScope = groupBy(pending, (article) => article.scope_level);
  const byReporter = [...groupBy(pending, (article) => article.author.id).values()]
    .map((articles) => ({ author: articles[0].author, count: articles.length }))
    .sort((a, b) => b.count - a.count);

  const myByStatus = groupBy(myArticles, (article) => article.status);
  const myPublished = myByStatus.get("published") ?? [];
  const myViews = myPublished.reduce((sum, article) => sum + article.views, 0);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-neutral-950 dark:text-white">{t("District dashboard", "जिल्ला ड्यासबोर्ड")}</h2>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            {t(
              "Submissions from your district's ward reporters, and your own articles.",
              "तपाईंको जिल्लाका वडा रिपोर्टरले पठाएका समाचार, र तपाईंका आफ्नै समाचार।",
            )}
          </p>
        </div>
        <Link href={href("/dashboard/reporter/new")} className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white">
          + {t("New article", "नयाँ समाचार")}
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label={newsStatusLabel("pending_review", lang)}
          value={formatCount(pending.length, lang)}
          accent="amber"
          hint={t("Waiting on your decision", "तपाईंको निर्णय पर्खिरहेका")}
        />
        <StatCard
          label={t("Reporters waiting", "पर्खिरहेका रिपोर्टर")}
          value={formatCount(byReporter.length, lang)}
          accent="brand"
          hint={t("With a submission in the queue", "जसका समाचार सूचीमा छन्")}
        />
        <StatCard
          label={t("Your published", "तपाईंका प्रकाशित")}
          value={formatCount(myPublished.length, lang)}
          accent="emerald"
          hint={t(`of ${myArticles.length} ${plural(myArticles.length, "article", "articles")} you wrote`, `तपाईंले लेखेका ${formatCount(myArticles.length, lang)} मध्ये`)}
        />
        <StatCard
          label={t("Your views", "तपाईंका भ्युज")}
          value={formatCount(myViews, lang)}
          accent="neutral"
          hint={t("Across your published articles", "तपाईंका सबै प्रकाशित समाचारमा")}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className={PANEL_CLASS}>
          <h3 className={PANEL_TITLE_CLASS}>{t("Queue by scope", "दायरा अनुसार सूची")}</h3>
          <div className="flex flex-col gap-2">
            {(Object.keys(SCOPE_COLOR) as ScopeLevel[]).map((scope) => (
              <BreakdownBar
                key={scope}
                label={scopeLabel(scope, lang)}
                value={byScope.get(scope)?.length ?? 0}
                total={pending.length}
                colorClass={SCOPE_COLOR[scope]}
              />
            ))}
          </div>
        </section>

        <section className={PANEL_CLASS}>
          <h3 className={PANEL_TITLE_CLASS}>{t("Queue by reporter", "रिपोर्टर अनुसार सूची")}</h3>
          {byReporter.length === 0 ? (
            <p className="text-sm text-neutral-500 dark:text-neutral-400">{t("No submissions waiting.", "कुनै समाचार पर्खिरहेको छैन।")}</p>
          ) : (
            <div className="flex flex-col gap-2">
              {byReporter.slice(0, TOP_REPORTERS).map(({ author, count }) => (
                <BreakdownBar key={author.id} label={authorDisplayName(author, lang)} value={count} total={pending.length} colorClass="bg-brand" />
              ))}
            </div>
          )}
        </section>

        <section className={PANEL_CLASS}>
          <div className="mb-3 flex items-center justify-between">
            <h3 className={PANEL_TITLE_CLASS.replace("mb-3 ", "")}>{t("Your articles", "तपाईंका समाचार")}</h3>
            <Link href={href("/dashboard/reporter")} className="text-sm font-medium text-brand hover:underline">
              {t("View all", "सबै हेर्नुहोस्")}
            </Link>
          </div>
          <div className="flex flex-col gap-2">
            {(Object.keys(STATUS_COLOR) as NewsStatus[]).map((status) => (
              <BreakdownBar
                key={status}
                label={newsStatusLabel(status, lang)}
                value={myByStatus.get(status)?.length ?? 0}
                total={myArticles.length}
                colorClass={STATUS_COLOR[status]}
              />
            ))}
          </div>
        </section>
      </div>

      <section>
        <h3 className="mb-2 text-lg font-bold text-neutral-950 dark:text-white">
          {t("Review queue", "समीक्षा सूची")} ({formatCount(pending.length, lang)})
        </h3>

        {pending.length === 0 ? (
          <EmptyState
            title={t("Nothing waiting for review", "समीक्षाका लागि केही पर्खिरहेको छैन")}
            description={t(
              "Articles your district's ward reporters submit for review show up here, each with Read, Approve and Reject. A submission is routed by the ward reporter's own ward (or the article's ward if they have none), and only within your edition.",
              "तपाईंको जिल्लाका वडा रिपोर्टरले समीक्षाका लागि पठाएका समाचार यहाँ पढ्ने, स्वीकृत गर्ने र अस्वीकार गर्ने विकल्पसहित देखिन्छन्। समाचार वडा रिपोर्टरकै वडा (नभए समाचारको वडा) अनुसार, तपाईंकै संस्करणभित्र मात्र आउँछ।",
            )}
          />
        ) : (
          <ul className="divide-y divide-neutral-200 dark:divide-neutral-800">
            {pending.map((article) => (
              <ReviewQueueRow
                key={article.id}
                article={article}
                reviewHref={href(`/dashboard/district-reporter/review/${article.slug}`)}
                approveAction={reviewArticleAction.bind(null, edition, article.slug, "approved")}
                rejectAction={reviewArticleAction.bind(null, edition, article.slug, "rejected")}
                lang={lang}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
