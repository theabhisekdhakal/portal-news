import Image from "next/image";
import Link from "next/link";
import { StatCard } from "@/components/dashboard/StatCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { listUsers } from "@/features/accounts/api";
import { userPhoto } from "@/features/accounts/types";
import { listAllAds } from "@/features/ads/api";
import { listAllArticles, listAllComments } from "@/features/news/api";
import { getSession } from "@/lib/session";
import { plural } from "@/lib/format";

export const metadata = { title: "Admin dashboard" };

const SECTIONS = [
  {
    href: "/dashboard/superadmin/news",
    title: "All articles",
    description: "Every article across every reporter and ward — including pending district-reporter reviews.",
    icon: "M4 4h16v16H4V4Zm3 4h10M7 10.5h10M7 13h6",
  },
  {
    href: "/dashboard/superadmin/comments",
    title: "Comment moderation",
    description: "Approve or reject pending reader comments.",
    icon: "M21 12a8 8 0 1 1-3.4-6.5L21 4l-1.2 4.3A7.96 7.96 0 0 1 21 12Z",
  },
  {
    href: "/dashboard/superadmin/users",
    title: "Users",
    description: "Manage reader, reporter and admin accounts.",
    icon: "M9 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-6 8a6 6 0 0 1 12 0M17 8a3 3 0 1 1 0 6M18 14a6 6 0 0 1 4 6",
  },
  {
    href: "/dashboard/superadmin/ads",
    title: "Ad slots",
    description: "Manage advertisements shown across the site.",
    icon: "M3 4h18v6H3V4Zm0 10h11v6H3v-6Z",
  },
  {
    href: "/dashboard/superadmin/analytics",
    title: "Analytics",
    description: "Site-wide traffic and engagement at a glance.",
    icon: "M4 19V5m5 14V9m5 10V3m5 16v-7",
  },
];

function SectionHeading({ title, action }: { title: string; action?: { href: string; label: string } }) {
  return (
    <div className="mb-4 flex items-center justify-between">
      <h2 className="text-sm font-semibold tracking-wide text-neutral-500 uppercase dark:text-neutral-400">{title}</h2>
      {action && (
        <Link href={action.href} className="text-sm font-medium text-brand hover:underline">
          {action.label} →
        </Link>
      )}
    </div>
  );
}

export default async function SuperadminDashboardPage() {
  // Guard + `me` already happened in layout.tsx — this only needs the access
  // token, which every page under this route can assume is present.
  const session = await getSession('admin');
  if (!session.accessToken) return null;
  const accessToken = session.accessToken;

  const [articles, users, ads, comments] = await Promise.all([
    listAllArticles(accessToken),
    listUsers(accessToken),
    listAllAds(accessToken),
    listAllComments(accessToken),
  ]);

  const pendingArticles = articles.results.filter((a) => a.status === "pending_review").length;
  // "Running" = what readers see now — the same display_status as Ad slots.
  const runningAds = ads.results.filter((a) => a.display_status === "running").length;
  const pendingComments = comments.results.filter((c) => c.status === "pending").length;

  const reporters = users.results.filter((u) => u.role.name === "reporter");
  // Article counts are the one thing listUsers can't give us — derive them
  // from the same listAllArticles call above rather than adding a per-row
  // request for each reporter.
  const articleCountByAuthor = new Map<number, number>();
  for (const article of articles.results) {
    articleCountByAuthor.set(article.author.id, (articleCountByAuthor.get(article.author.id) ?? 0) + 1);
  }

  return (
    <div className="flex flex-col gap-10">
      <section>
        <SectionHeading title="Overview" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <StatCard label="Articles" value={articles.count} hint={`${pendingArticles} pending review`} accent="brand" href="/dashboard/superadmin/news" />
          <StatCard label="Reporters" value={reporters.length} hint={`${users.count} ${plural(users.count, "user", "users")} total`} accent="neutral" />
          <StatCard label="Running ads" value={runningAds} hint={`${ads.count} total`} accent="emerald" />
          <StatCard label="Pending comments" value={pendingComments} hint={`${comments.count} total`} accent="amber" />
          <StatCard label="Users" value={users.count} hint="readers, reporters, admins" accent="neutral" />
        </div>
      </section>

      <section>
        <SectionHeading title="Reporters" action={{ href: "/dashboard/superadmin/users", label: "Manage all users" }} />
        {reporters.length === 0 ? (
          <EmptyState title="No reporters yet" description="Promote a reader to reporter from Users to see them here." />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-neutral-200 text-left text-xs font-semibold tracking-wide text-neutral-500 uppercase dark:border-neutral-800">
                  <th className="px-4 py-3">Reporter</th>
                  <th className="px-4 py-3">Level</th>
                  <th className="px-4 py-3">Ward</th>
                  <th className="px-4 py-3">Articles</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-neutral-900">
                {reporters.map((reporter) => (
                  <tr key={reporter.id}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {userPhoto(reporter) ? (
                          <Image src={userPhoto(reporter)!} alt="" width={32} height={32} className="h-8 w-8 shrink-0 rounded-full object-cover" />
                        ) : (
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand/10 text-xs font-bold text-brand">
                            {reporter.full_name.charAt(0).toUpperCase()}
                          </span>
                        )}
                        <div className="min-w-0">
                          <p className="truncate font-medium text-neutral-900 dark:text-neutral-100">{reporter.full_name}</p>
                          <p className="truncate text-xs text-neutral-500">
                            {reporter.reporter_profile?.designation || reporter.email}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          reporter.reporter_profile?.level === "international"
                            ? "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300"
                            : reporter.reporter_profile?.level === "national"
                            ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                            : reporter.reporter_profile?.level === "district"
                            ? "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300"
                            : "bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300"
                        }`}
                      >
                        {reporter.reporter_profile?.level === "international"
                          ? "International reporter"
                          : reporter.reporter_profile?.level === "national"
                          ? "National reporter"
                          : reporter.reporter_profile?.level === "district"
                            ? "District reporter"
                            : "Ward reporter"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-neutral-500">{reporter.ward ?? "—"}</td>
                    <td className="px-4 py-3 text-neutral-500">{articleCountByAuthor.get(reporter.id) ?? 0}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          reporter.is_active
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-400"
                            : "bg-neutral-100 text-neutral-500 dark:bg-neutral-900 dark:text-neutral-400"
                        }`}
                      >
                        {reporter.is_active ? "Active" : "Deactivated"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <SectionHeading title="Manage" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SECTIONS.map((section) => (
            <Link
              key={section.href}
              href={section.href}
              className="group flex items-start gap-3.5 rounded-xl border border-neutral-200 bg-white p-4 transition hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-md dark:border-neutral-800 dark:bg-neutral-900"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand transition group-hover:bg-brand group-hover:text-white">
                <svg aria-hidden viewBox="0 0 24 24" fill="none" className="h-5 w-5">
                  <path d={section.icon} stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <div className="min-w-0">
                <h3 className="font-semibold text-neutral-900 dark:text-neutral-100">{section.title}</h3>
                <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">{section.description}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
