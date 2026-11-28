import { BreakingNewsForm } from "@/components/dashboard/BreakingNewsForm";
import { createBreakingNewsAction } from "@/features/news/actions";
import { getCategories } from "@/features/news/api";
import { listProvinces } from "@/features/locations/api";
import { langForEdition, type Edition } from "@/lib/edition";
import { pickBilingual } from "@/lib/format";
import { safely } from "@/lib/safe";

export async function generateMetadata({ params }: { params: Promise<{ edition: Edition }> }) {
  const { edition } = await params;
  return { title: pickBilingual("Breaking news", "ताजा खबर", langForEdition(edition)) };
}

export default async function BreakingNewsPage({ params }: { params: Promise<{ edition: Edition }> }) {
  const { edition } = await params;
  // Guard already happened in the shared dashboard layout — every reporter
  // level and the superadmin may publish breaking news.
  const categories = await safely(getCategories(edition), []);
  const provinces = await safely(listProvinces(), { count: 0, next: null, previous: null, results: [] });
  const action = createBreakingNewsAction.bind(null, edition);

  return (
    <div>
      <h2 className="mb-4 text-lg font-bold text-neutral-950 dark:text-white">
        {pickBilingual("Breaking news", "ताजा खबर", langForEdition(edition))}
      </h2>
      <BreakingNewsForm action={action} categories={categories} provinces={provinces.results} edition={edition} />
    </div>
  );
}
