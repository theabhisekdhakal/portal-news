import { redirect } from "next/navigation";

export default async function LegacyCategoryRedirect({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  redirect(`/en/category/${slug}`);
}
