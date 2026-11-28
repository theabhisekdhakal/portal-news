import { redirect } from "next/navigation";

export default function LegacyReporterDashboardRedirect() {
  redirect("/en/dashboard/reporter");
}
