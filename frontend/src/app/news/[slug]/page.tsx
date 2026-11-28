import { redirect } from "next/navigation";

// Legacy unprefixed URL — redirects to the English edition (CLAUDE.md pasted-content Phase 2).
export default async function LegacyNewsRedirect({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  redirect(`/en/news/${slug}`);
}
