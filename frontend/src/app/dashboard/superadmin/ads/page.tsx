import { AdForm } from "@/components/dashboard/AdForm";
import Link from "next/link";
import { AdRow } from "@/components/dashboard/AdRow";
import { AD_STATUS_LABEL, AD_STATUS_ORDER } from "@/components/dashboard/AdStatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { listAllAds } from "@/features/ads/api";
import type { AdDisplayStatus } from "@/features/ads/types";
import { getSession } from "@/lib/session";

export const metadata = { title: "Ad slots" };

const isStatus = (value: string | undefined): value is AdDisplayStatus =>
  AD_STATUS_ORDER.includes(value as AdDisplayStatus);

export default async function AdsAdminPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const session = await getSession('admin');
  if (!session.accessToken) return null;
  const ads = await listAllAds(session.accessToken);
  const { status } = await searchParams;
  const filter = isStatus(status) ? status : undefined;

  // Running first, then scheduled, paused, ended; newest window first within
  // each (Django's default order, kept by the stable sort).
  const sorted = [...ads.results].sort(
    (a, b) => AD_STATUS_ORDER.indexOf(a.display_status) - AD_STATUS_ORDER.indexOf(b.display_status),
  );
  const visible = filter ? sorted.filter((ad) => ad.display_status === filter) : sorted;
  const countOf = (s: AdDisplayStatus) => ads.results.filter((ad) => ad.display_status === s).length;
  const chipClass = (active: boolean) =>
    `rounded-full border px-3 py-1 text-sm font-medium transition-colors ${
      active
        ? "border-brand bg-brand text-white"
        : "border-neutral-200 text-neutral-600 hover:border-brand hover:text-brand dark:border-neutral-700 dark:text-neutral-300"
    }`;

  return (
    <div>
      <h1 className="mb-4 text-xl font-bold text-neutral-950 dark:text-white">Ad slots</h1>

      <div className="mb-8">
        <AdForm />
      </div>

      {ads.results.length > 0 && (
        <nav aria-label="Filter by status" className="mb-4 flex flex-wrap gap-2">
          <Link href="/dashboard/superadmin/ads" className={chipClass(!filter)}>
            All ({ads.results.length})
          </Link>
          {AD_STATUS_ORDER.map((s) => (
            <Link key={s} href={`/dashboard/superadmin/ads?status=${s}`} className={chipClass(filter === s)}>
              {AD_STATUS_LABEL[s]} ({countOf(s)})
            </Link>
          ))}
        </nav>
      )}

      {ads.results.length === 0 ? (
        <EmptyState title="No ads yet" />
      ) : visible.length === 0 ? (
        <EmptyState title={`No ${AD_STATUS_LABEL[filter!].toLowerCase()} ads`} />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-left text-xs font-semibold tracking-wide text-neutral-500 uppercase dark:border-neutral-800">
                <th className="px-4 py-3">Advertiser</th>
                <th className="px-4 py-3">Slot</th>
                <th className="px-4 py-3">Edition</th>
                <th className="px-4 py-3">Window</th>
                <th className="px-4 py-3">Impressions / clicks</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-900">
              {visible.map((ad) => (
                <AdRow key={ad.id} ad={ad} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
