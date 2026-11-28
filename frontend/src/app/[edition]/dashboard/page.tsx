import { redirect } from "next/navigation";
import { getMe } from "@/features/accounts/api";
import { isReviewerLevel } from "@/features/accounts/types";
import { editionHref, type Edition } from "@/lib/edition";
import { getStaffSession } from "@/lib/session";

// No content of its own — it only picks the landing view (each with the
// ReporterNav sidebar, via layout.tsx): a district reporter lands on their
// district dashboard, everyone else on /dashboard/reporter. Also gives
// /[edition]/dashboard a page.tsx so it doesn't 404 before the layout's auth
// guard even runs.
export default async function DashboardIndexPage({ params }: { params: Promise<{ edition: Edition }> }) {
  const { edition } = await params;
  const session = await getStaffSession(edition);
  // Not logged in: the layout's guard redirects to /login.
  if (!session.accessToken) return null;

  const me = await getMe(session.accessToken);
  const landing = isReviewerLevel(me.reporter_profile?.level) ? "/dashboard/district-reporter" : "/dashboard/reporter";
  redirect(editionHref(edition, landing));
}
