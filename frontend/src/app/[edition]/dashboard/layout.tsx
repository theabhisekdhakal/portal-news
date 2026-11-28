import Image from "next/image";
import { notFound, redirect } from "next/navigation";
import { ReporterLevelBadge } from "@/components/dashboard/ReporterLevelBadge";
import { ReporterNav } from "@/components/dashboard/ReporterNav";
import { getMe } from "@/features/accounts/api";
import { isReviewerLevel, userPhoto } from "@/features/accounts/types";
import { getWardLocation } from "@/features/locations/api";
import { pickBilingual, reporterCoverage, reporterLevelLabel } from "@/lib/format";
import { safely } from "@/lib/safe";
import { editionHref, isEdition, langForEdition } from "@/lib/edition";
import { getStaffSession } from "@/lib/session";
import { NOINDEX } from "@/lib/seo";

// Newsroom tools, never search results — every page under here inherits this.
export const metadata = { robots: NOINDEX };

// Centralizes the guard every reporter/district-reporter page used to repeat
// individually (getSession(edition) -> redirect if no token -> getMe ->
// redirect if not reporter/superadmin) and the shared chrome (sidebar nav +
// top bar) around every section — same pattern as dashboard/superadmin/layout.tsx.

export default async function DashboardLayout({ children, params }: LayoutProps<"/[edition]/dashboard">) {
  const { edition } = await params;
  if (!isEdition(edition)) notFound();
  const href = (path: string) => editionHref(edition, path);
  const lang = langForEdition(edition);
  // The edition's own reporter session, or the superadmin's (who has no
  // edition session of their own) — see lib/session.ts#getStaffSession.
  const session = await getStaffSession(edition);
  if (!session.accessToken) redirect(href("/login"));

  const me = await getMe(session.accessToken);
  if (me.role.name !== "reporter" && me.role.name !== "superadmin") redirect(href("/"));

  const photo = userPhoto(me);
  const isSuperadmin = me.role.name === "superadmin";
  const level = me.reporter_profile?.level;
  const isDistrictReporter = isReviewerLevel(level) || isSuperadmin;
  // Only ward/district reporters' coverage is tied to their ward; a lookup
  // failure just drops the place name, it shouldn't take the dashboard down.
  const needsLocation = !isSuperadmin && me.ward !== null && (level === undefined || level === "ward" || level === "district");
  const location = needsLocation ? await safely(getWardLocation(me.ward!), null) : null;

  return (
    // Breaks out of the edition layout's centered `max-w-[1800px]` + padded
    // `<main>` (src/app/[edition]/layout.tsx) so the dashboard shell spans the
    // full viewport width, and cancels `<main>`'s `py-6` top padding (-mt-6)
    // so this header sits flush against the site Header above it, no gap.
    <div className="relative left-1/2 -mt-6 w-screen max-w-none -translate-x-1/2 flex h-full flex-col">
      {/* Flush bar spanning the full dashboard width, no rounding or floating
          card — same treatment as dashboard/superadmin/layout.tsx's header.
          Sticky so it stays attached to the top of the viewport, full-width,
          as the reporter scrolls through the sections below it. */}
      <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-neutral-200 bg-white px-4 py-4 sm:px-6 dark:border-neutral-800 dark:bg-neutral-900">
        <div className="flex items-center gap-3">
          {photo ? (
            <Image src={photo} alt="" width={44} height={44} className="h-11 w-11 shrink-0 rounded-full object-cover" />
          ) : (
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-lg font-bold text-white">
              {me.full_name.charAt(0).toUpperCase()}
            </span>
          )}
          <div>
            <h1 className="text-lg font-bold text-neutral-950 dark:text-white">
              {isSuperadmin
                ? pickBilingual("Superadmin dashboard", "सुपरएडमिन ड्यासबोर्ड", lang)
                : pickBilingual(`${reporterLevelLabel(level)} dashboard`, `${reporterLevelLabel(level, lang)} ड्यासबोर्ड`, lang)}
            </h1>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-neutral-500 dark:text-neutral-400">
              <span>{me.full_name}</span>
              {!isSuperadmin && (
                <>
                  <ReporterLevelBadge level={level} lang={lang} />
                  <span>· {reporterCoverage(level, location, lang)}</span>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="flex flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row">
        <ReporterNav edition={edition} isDistrictReporter={isDistrictReporter} isSuperadmin={isSuperadmin} />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
