import { notFound } from "next/navigation";
import { AdSlot } from "@/components/ads/AdSlot";
import { NewsBannerCard } from "@/components/news/NewsBannerCard";
import { NewsGridCard } from "@/components/news/NewsGridCard";
import { JsonLd } from "@/components/seo/JsonLd";
import { Pagination } from "@/components/ui/Pagination";
import { EmptyState } from "@/components/ui/EmptyState";
import { getBannerNews, getCategories, getNewsFeed } from "@/features/news/api";
import { sortByLatest } from "@/features/news/client-ranking";
import type { Category, CategoryTree } from "@/features/news/types";
import { categoryDescription, categoryTitle, counterpartSlugs } from "@/lib/category-seo";
import { pickBilingual } from "@/lib/format";
import { editionHref, otherEdition, type Edition } from "@/lib/edition";
import { safely } from "@/lib/safe";
import { breadcrumbJsonLd, homeCrumb, NOINDEX, pageAlternates, socialMetadata } from "@/lib/seo";
import { getSession } from "@/lib/session";
import type { Metadata } from "next";

function findCategory(categories: Awaited<ReturnType<typeof getCategories>>, slug: string): Category | CategoryTree | undefined {
  for (const top of categories) {
    if (top.slug === slug) return top;
    const child = top.children.find((c) => c.slug === slug);
    if (child) return child;
  }
  return undefined;
}

/** The same section's page in the other edition, if it has one — e.g.
 * /en/category/politics <-> /np/category/rajniti — for hreflang. */
async function counterpartPath(edition: Edition, slug: string): Promise<string | undefined> {
  const other = otherEdition(edition);
  const categories = await safely(getCategories(other), []);
  const match = counterpartSlugs(slug).map((s) => findCategory(categories, s)).find(Boolean);
  return match ? editionHref(other, `/category/${match.slug}`) : undefined;
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ edition: Edition; slug: string }>;
  searchParams: Promise<{ page?: string }>;
}): Promise<Metadata> {
  const { edition, slug } = await params;
  const { page } = await searchParams;
  const categories = await safely(getCategories(edition), []);
  const category = findCategory(categories, slug);
  if (!category) return { title: pickBilingual("Category not found", "विधा फेला परेन", edition), robots: NOINDEX };

  const name = pickBilingual(category.name, category.name_np, edition);
  const pageNumber = Number(page ?? 1);
  // Each page of the listing is its own canonical page; page 1 has no ?page.
  const pageSuffix = pageNumber > 1 ? pickBilingual(` — Page ${pageNumber}`, ` — पृष्ठ ${pageNumber}`, edition) : "";
  const title = categoryTitle(name, edition) + pageSuffix;
  const description = categoryDescription(category.slug, name, edition) + pageSuffix;
  const path = editionHref(edition, `/category/${category.slug}`);
  const canonical = pageNumber > 1 ? `${path}?page=${pageNumber}` : path;
  const other = await counterpartPath(edition, category.slug);

  return {
    title,
    description,
    alternates: pageAlternates(edition, { [edition]: path, ...(other ? { [otherEdition(edition)]: other } : {}) }, canonical),
    ...socialMetadata({ edition, title, description, path: canonical }),
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ edition: Edition; slug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { edition, slug } = await params;
  const { page: pageParam } = await searchParams;
  const page = Number(pageParam ?? 1);

  const categories = await safely(getCategories(edition), []);
  const category = findCategory(categories, slug);
  if (!category) notFound();

  const session = await getSession(edition);
  const feed = await safely(
    getNewsFeed({ edition, category: category.id, ward: session.wardId, page, page_size: 20, accessToken: session.accessToken }),
    { count: 0, next: null, previous: null, results: [] },
  );

  // The feed leaves out stories on the homepage banner, which are often the
  // newest ones, so page 1 adds this category's back.
  const homepageBanners = page === 1 ? await safely(getBannerNews(edition), []) : [];
  const stories = sortByLatest([...homepageBanners.filter((article) => article.category.id === category.id), ...feed.results]);
  const lead = page === 1 ? stories[0] : undefined;
  const rest = lead ? stories.slice(1) : stories;

  const name = pickBilingual(category.name, category.name_np, session.lang);
  const breadcrumbs = breadcrumbJsonLd([homeCrumb(edition), { name, path: editionHref(edition, `/category/${category.slug}`) }]);

  return (
    <div className="full-bleed px-4 sm:px-6 lg:px-10 xl:px-14">
      <JsonLd data={breadcrumbs} />
      <AdSlot slot="home_top" edition={edition} className="mb-6" />

      <h1 className="mb-4 border-b-2 border-brand pb-1 text-2xl font-bold text-neutral-950">{name}</h1>

      {stories.length === 0 && (
        <EmptyState title={pickBilingual("No articles in this category yet", "यो विधामा अहिलेसम्म कुनै समाचार छैन", session.lang)} />
      )}
      {/* Cancels the page padding: the banner runs edge to edge, as on the homepage. */}
      {lead && (
        <div className="-mx-4 mb-16 sm:-mx-6 sm:mb-20 lg:-mx-10 xl:-mx-14">
          <NewsBannerCard article={lead} lang={session.lang} edition={edition} priority />
        </div>
      )}
      <div className="grid grid-cols-1 gap-x-12 gap-y-14 sm:grid-cols-2 lg:grid-cols-4 xl:gap-x-16">
        {rest.map((article) => (
          <NewsGridCard
            key={article.id}
            article={article}
            lang={session.lang}
            edition={edition}
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
          />
        ))}
      </div>

      <Pagination basePath={editionHref(edition, `/category/${slug}`)} page={page} hasNext={Boolean(feed.next)} hasPrevious={Boolean(feed.previous)} />
      <AdSlot slot="home_side" edition={edition} className="mx-auto mt-8 max-w-90" />
    </div>
  );
}
