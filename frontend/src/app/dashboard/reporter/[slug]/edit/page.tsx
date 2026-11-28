import { redirect } from "next/navigation";

export default async function LegacyReporterEditRedirect({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  redirect(`/en/dashboard/reporter/${slug}/edit`);
}
