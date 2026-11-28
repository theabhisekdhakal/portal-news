import { BreakdownBar } from "@/components/dashboard/BreakdownBar";
import { StatCard } from "@/components/dashboard/StatCard";
import { listUsers } from "@/features/accounts/api";
import type { RoleName } from "@/features/accounts/types";
import { AD_STATUS_BAR, AD_STATUS_LABEL, AD_STATUS_ORDER } from "@/components/dashboard/AdStatusBadge";
import { listAllAds } from "@/features/ads/api";
import type { AdSlot } from "@/features/ads/types";
import { listAllArticles, listAllComments } from "@/features/news/api";
import type { CommentStatus, NewsStatus } from "@/features/news/types";
import { getSession } from "@/lib/session";

export const metadata = { title: "Analytics" };

// Same colors StatusBadge/UserRow/AdRow already use for these categories
// elsewhere in the dashboard, so a status reads the same everywhere it shows up.
const STATUS_COLOR: Record<NewsStatus, string> = {
  draft: "bg-neutral-400",
  pending_review: "bg-amber-400",
  published: "bg-emerald-500",
  rejected: "bg-red-400",
  archived: "bg-slate-400",
};

const ROLE_COLOR: Record<RoleName, string> = {
  superadmin: "bg-brand",
  reporter: "bg-indigo-500",
  reader: "bg-neutral-400",
};

const COMMENT_COLOR: Record<CommentStatus, string> = {
  pending: "bg-amber-400",
  approved: "bg-emerald-500",
  rejected: "bg-red-400",
};

const SLOT_COLOR: Record<AdSlot, string> = {
  home_top: "bg-brand",
  home_side: "bg-indigo-500",
  article_inline: "bg-emerald-500",
  article_bottom: "bg-amber-400",
};

function countBy<T extends string>(items: T[]): Partial<Record<T, number>> {
  const counts: Partial<Record<T, number>> = {};
  for (const item of items) counts[item] = (counts[item] ?? 0) + 1;
  return counts;
}

export default async function AnalyticsPage() {
  const session = await getSession('admin');
  if (!session.accessToken) return null;
  const accessToken = session.accessToken;

  const [articles, users, ads, comments] = await Promise.all([
    listAllArticles(accessToken),
    listUsers(accessToken),
    listAllAds(accessToken),
    listAllComments(accessToken),
  ]);

  const articlesByStatus = countBy(articles.results.map((a) => a.status));
  const usersByRole = countBy(users.results.map((u) => u.role.name));
  const commentsByStatus = countBy(comments.results.map((c) => c.status));
  const adsBySlot = countBy(ads.results.map((a) => a.slot));
  const adsByStatus = countBy(ads.results.map((a) => a.display_status));

  const totalImpressions = ads.results.reduce((sum, ad) => sum + ad.impressions, 0);
  const totalClicks = ads.results.reduce((sum, ad) => sum + ad.clicks, 0);
  const ctr = totalImpressions > 0 ? ((totalClicks / totalImpressions) * 100).toFixed(2) : "0.00";

  return (
    <div>
      <h1 className="mb-4 text-xl font-bold text-neutral-950 dark:text-white">Analytics</h1>

      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Ad impressions" value={totalImpressions.toLocaleString()} accent="neutral" />
        <StatCard label="Ad clicks" value={totalClicks.toLocaleString()} accent="neutral" />
        <StatCard label="Click-through rate" value={`${ctr}%`} accent="brand" />
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <section className="rounded-lg border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
          <h2 className="mb-3 text-sm font-semibold tracking-wide text-neutral-500 uppercase">Articles by status</h2>
          <div className="flex flex-col gap-2">
            {(Object.keys(STATUS_COLOR) as NewsStatus[]).map((status) => (
              <BreakdownBar
                key={status}
                label={status.replace("_", " ")}
                value={articlesByStatus[status] ?? 0}
                total={articles.count}
                colorClass={STATUS_COLOR[status]}
              />
            ))}
          </div>
        </section>

        <section className="rounded-lg border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
          <h2 className="mb-3 text-sm font-semibold tracking-wide text-neutral-500 uppercase">Users by role</h2>
          <div className="flex flex-col gap-2">
            {(Object.keys(ROLE_COLOR) as RoleName[]).map((role) => (
              <BreakdownBar
                key={role}
                label={role}
                value={usersByRole[role] ?? 0}
                total={users.count}
                colorClass={ROLE_COLOR[role]}
              />
            ))}
          </div>
        </section>

        <section className="rounded-lg border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
          <h2 className="mb-3 text-sm font-semibold tracking-wide text-neutral-500 uppercase">Comments by status</h2>
          <div className="flex flex-col gap-2">
            {(Object.keys(COMMENT_COLOR) as CommentStatus[]).map((status) => (
              <BreakdownBar
                key={status}
                label={status}
                value={commentsByStatus[status] ?? 0}
                total={comments.count}
                colorClass={COMMENT_COLOR[status]}
              />
            ))}
          </div>
        </section>

        <section className="rounded-lg border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
          <h2 className="mb-3 text-sm font-semibold tracking-wide text-neutral-500 uppercase">Ads by slot</h2>
          <div className="flex flex-col gap-2">
            {(Object.keys(SLOT_COLOR) as AdSlot[]).map((slot) => (
              <BreakdownBar
                key={slot}
                label={slot.replace("_", " ")}
                value={adsBySlot[slot] ?? 0}
                total={ads.count}
                colorClass={SLOT_COLOR[slot]}
              />
            ))}
          </div>
        </section>

        {/* Same status the Ad slots table shows (Django's display_status). */}
        <section className="rounded-lg border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
          <h2 className="mb-3 text-sm font-semibold tracking-wide text-neutral-500 uppercase">Ads by status</h2>
          <div className="flex flex-col gap-2">
            {AD_STATUS_ORDER.map((status) => (
              <BreakdownBar
                key={status}
                label={AD_STATUS_LABEL[status]}
                value={adsByStatus[status] ?? 0}
                total={ads.count}
                colorClass={AD_STATUS_BAR[status]}
              />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
