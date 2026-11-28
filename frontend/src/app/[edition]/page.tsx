import { Fragment } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getBannerNews, getBreakingNews, getCategories, getFollowedStories, getNewsFeed } from "@/features/news/api";
import { getMediaList, getPhotoOfTheDay } from "@/features/media/api";
import { rankByViews, sortCategoriesByPriority } from "@/features/news/client-ranking";
import { AdSlot } from "@/components/ads/AdSlot";
import { BannerCarousel } from "@/components/news/BannerCarousel";
import { BlogSection } from "@/components/news/BlogSection";
import { BreakingNewsBar } from "@/components/news/BreakingNewsBar";
import { FollowedStories } from "@/components/news/FollowedStories";
import { CategoryRow } from "@/components/news/CategoryRow";
import { EditorialSection } from "@/components/news/EditorialSection";
import { HeadlineItem } from "@/components/news/HeadlineItem";
import { HeroCard } from "@/components/news/HeroCard";
import { MediaSlider } from "@/components/media/MediaSlider";
import { PhotoOfTheDayCard } from "@/components/media/PhotoOfTheDayCard";
import { NewsAutoSlider } from "@/components/news/NewsAutoSlider";
import { NewsCard } from "@/components/news/NewsCard";
import { OpinionSection } from "@/components/news/OpinionSection";
import { JsonLd } from "@/components/seo/JsonLd";
import { Pagination } from "@/components/ui/Pagination";
import { EmptyState } from "@/components/ui/EmptyState";
import { pickBilingual } from "@/lib/format";
import { editionHref, type Edition } from "@/lib/edition";
import { safely } from "@/lib/safe";
import {
  bothEditions,
  homeTitle,
  NOINDEX,
  organizationJsonLd,
  pageAlternates,
  siteDescription,
  socialMetadata,
  websiteJsonLd,
} from "@/lib/seo";
import { getSession } from "@/lib/session";
import type { Paginated } from "@/types/api";
import { DEDICATED_SECTION_SLUGS, type CategoryTree, type NewsListItem } from "@/features/news/types";
import type { MediaListItem } from "@/features/media/types";

const EMPTY_FEED: Paginated<NewsListItem> = { count: 0, next: null, previous: null, results: [] };
const EMPTY_MEDIA_FEED: Paginated<MediaListItem> = { count: 0, next: null, previous: null, results: [] };
const WIDE_CATEGORY_SLUGS = ["entertainment", "sports"];

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ edition: Edition }>;
  searchParams: Promise<{ page?: string; search?: string }>;
}): Promise<Metadata> {
  const { edition } = await params;
  const { page, search } = await searchParams;
  const pageNumber = Number(page ?? 1);
  const title = homeTitle(edition);
  const description = siteDescription(edition);
  const paths = bothEditions("/");
  // Later pages of the feed are their own canonical page; page 1 has no ?page.
  const canonical = pageNumber > 1 ? `${paths[edition]}?page=${pageNumber}` : paths[edition];

  return {
    title: { absolute: title },
    description,
    alternates: pageAlternates(edition, paths, canonical),
    ...socialMetadata({ edition, title, description, path: paths[edition] }),
    // Search results (?search=) are thin, endless duplicates of articles.
    robots: search ? NOINDEX : undefined,
  };
}

export default async function HomePage({
  params,
  searchParams,
}: {
  params: Promise<{ edition: Edition }>;
  searchParams: Promise<{ page?: string; search?: string }>;
}) {
  const { edition } = await params;
  const { page: pageParam, search } = await searchParams;
  const page = Number(pageParam ?? 1);
  const session = await getSession(edition);

  const [feed, discoveryFeed, categories, media, breaking, banner, followed, photoOfTheDay] = await Promise.all([
    search
      ? safely(
          getNewsFeed({ edition, ward: session.wardId, page, page_size: 13, search, accessToken: session.accessToken }),
          EMPTY_FEED,
        )
      : Promise.resolve(EMPTY_FEED),
    page === 1 && !search
      ? safely(
          getNewsFeed({ edition, ward: session.wardId, page_size: 20, accessToken: session.accessToken }),
          EMPTY_FEED,
        )
      : Promise.resolve(EMPTY_FEED),
    page === 1 && !search ? safely(getCategories(edition), [] as CategoryTree[]) : Promise.resolve([] as CategoryTree[]),
    page === 1 && !search ? safely(getMediaList({ edition }), EMPTY_MEDIA_FEED) : Promise.resolve(EMPTY_MEDIA_FEED),
    page === 1 && !search ? safely(getBreakingNews(edition), [] as NewsListItem[]) : Promise.resolve([] as NewsListItem[]),
    page === 1 && !search ? safely(getBannerNews(edition), [] as NewsListItem[]) : Promise.resolve([] as NewsListItem[]),
    page === 1 && !search && session.followedSlugs.length > 0
      ? safely(getFollowedStories(edition, session.followedSlugs), [] as NewsListItem[])
      : Promise.resolve([] as NewsListItem[]),
    page === 1 && !search ? safely(getPhotoOfTheDay(edition, session.accessToken), null) : Promise.resolve(null),
  ]);

  const [hero, ...rest] = feed.results;
  const sidebarItems = rest.slice(0, 6);
  const gridItems = rest.slice(6);

  const latestMedia = media.results;
  // Banner = the 3 newest stories a reporter picked as "Banner news", from
  // any category (`getBannerNews`). Django leaves them out of every feed
  // while they are on the banner, so the CategoryRows below don't repeat
  // them; a 4th pushes the oldest back into its own CategoryRow.
  const trending = rankByViews(discoveryFeed.results).slice(0, 10);
  // "Opinion", "Blog" and "Editorial" get their own dedicated sidebar sections (see
  // OpinionSection, BlogSection, EditorialSection below), so they're excluded from the
  // full-width category rows.
  const sectionCategories = sortCategoriesByPriority(
    categories.filter((c) => !DEDICATED_SECTION_SLUGS.includes(c.slug)),
  );
  // "Entertainment" and "Sports" break out of the two-column layout into
  // full-width, 4-across rows below it (followed by Podcasts & Videos).
  const wideCategories = sectionCategories.filter((c) => WIDE_CATEGORY_SLUGS.includes(c.slug));
  const mainCategories = sectionCategories.filter((c) => !WIDE_CATEGORY_SLUGS.includes(c.slug));
  const blogCategory = categories.find((c) => c.slug === "blog");
  // Photo of the Day sits right below Entertainment; an edition without an
  // Entertainment category gets it after the wide rows instead.
  const hasEntertainment = wideCategories.some((c) => c.slug === "entertainment");
  const photoSection = photoOfTheDay && (
    <PhotoOfTheDayCard photo={photoOfTheDay} lang={session.lang} edition={edition} isAuthenticated={session.isAuthenticated} variant="section" className="mt-16 first:mt-0" />
  );

  return (
    <div>
      {/* Site name + publisher for Google: the name shown in results, the
          logo and the social profiles (lib/seo.ts). */}
      {!search && <JsonLd data={[websiteJsonLd(edition), organizationJsonLd()]} />}
      {/* The page's one heading for search engines and screen readers; the
          masthead in the header is a link, not a heading. */}
      {!search && <h1 className="sr-only">{homeTitle(edition)}</h1>}
      {page === 1 && !search && (
        <div className="full-bleed">
          <div className="px-4 sm:px-6 lg:px-10 xl:px-14">
            {/* On mobile the bar is pulled edge-to-edge with -mx-4 so it
                touches both sides of the screen; on sm+ the outer padding
                takes over and the bar sits inside the content column. */}
            <div className="-mx-4 sm:mx-0">
              <BreakingNewsBar items={breaking} lang={session.lang} edition={edition} />
            </div>
            <FollowedStories items={followed} lang={session.lang} edition={edition} />
          </div>
          {/* Editorial slot + banners run edge to edge across the whole screen.
              Editorial renders nothing until an editorial is posted. */}
          <EditorialSection lang={session.lang} edition={edition} variant="banner" />
          <BannerCarousel items={banner} lang={session.lang} edition={edition} />
        </div>
      )}

      <AdSlot slot="home_top" edition={edition} size="main" className="mb-6" />

      {search ? (
        <>
          <div className="mb-4 border-b-2 border-brand pb-1.5">
            <h1 className="text-lg font-bold tracking-wide text-neutral-900 uppercase">
              {`${pickBilingual("Search results for", "खोजीको नतिजा:", session.lang)} "${search}"`}
            </h1>
          </div>

          {!hero ? (
            <EmptyState
              title={pickBilingual("No news to show yet", "देखाउन कुनै समाचार छैन", session.lang)}
              description={pickBilingual("Either nothing is published, or the backend API isn't reachable — see frontend/README.md to start it.", "कुनै समाचार प्रकाशित भएको छैन, वा ब्याकएन्ड API सम्पर्कमा छैन।", session.lang)}
            />
          ) : (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
              <div className="lg:col-span-2">
                <HeroCard article={hero} lang={session.lang} edition={edition} />

                {gridItems.length > 0 && (
                  <div className="mt-8 grid grid-cols-1 gap-x-6 border-t border-neutral-200 pt-2 sm:grid-cols-2">
                    {gridItems.map((article) => (
                      <NewsCard key={article.id} article={article} lang={session.lang} edition={edition} />
                    ))}
                  </div>
                )}
              </div>

              <aside className="lg:sticky lg:top-4 lg:self-start">
                {sidebarItems.length > 0 && (
                  <>
                    <h2 className="border-b-2 border-brand pb-1.5 text-xl font-extrabold tracking-wide text-neutral-900 uppercase sm:text-2xl">
                      {pickBilingual("More results", "थप नतिजा", session.lang)}
                    </h2>
                    <ul className="divide-y divide-neutral-200">
                      {sidebarItems.map((article) => (
                        <HeadlineItem key={article.id} article={article} lang={session.lang} edition={edition} />
                      ))}
                    </ul>
                  </>
                )}
                <AdSlot slot="home_side" edition={edition} className="mt-6" />
                <EditorialSection lang={session.lang} edition={edition} />
                <OpinionSection lang={session.lang} edition={edition} />
              </aside>
            </div>
          )}

          <Pagination basePath={editionHref(edition, '/')} page={page} hasNext={Boolean(feed.next)} hasPrevious={Boolean(feed.previous)} />
        </>
      ) : (
        <div className="full-bleed px-4 sm:px-6 lg:px-10 xl:px-14">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_360px] lg:gap-14">
            <div className="min-w-0">
              {trending.length > 0 && (
                <section className="mb-12">
                  <div className="mb-3 flex items-center justify-between border-b-2 border-brand pb-1.5">
                    <h2 className="text-xl font-extrabold tracking-wide text-neutral-900 uppercase sm:text-2xl">
                      🔥 {pickBilingual('Trending Now', 'ट्रेन्डिङ', session.lang)}
                    </h2>
                  </div>
                  <NewsAutoSlider items={trending} lang={session.lang} edition={edition} />
                </section>
              )}

              {sectionCategories.length === 0 ? (
                <EmptyState
                  title={pickBilingual("No news to show yet", "देखाउन कुनै समाचार छैन", session.lang)}
                  description={pickBilingual("Either nothing is published, or the backend API isn't reachable — see frontend/README.md to start it.", "कुनै समाचार प्रकाशित भएको छैन, वा ब्याकएन्ड API सम्पर्कमा छैन।", session.lang)}
                />
              ) : (
                mainCategories.map((category) => (
                  <Fragment key={category.id}>
                    {category.slug === "society" && (
                      <AdSlot slot="home_top" edition={edition} size="main" index={1} className="mt-12 first:mt-0" />
                    )}
                    <CategoryRow category={category} lang={session.lang} edition={edition} />
                  </Fragment>
                ))
              )}

              {/* Closes out the left column so it doesn't end short of the sidebar
                  (the gap above the full-width World row). */}
              <AdSlot slot="home_top" edition={edition} size="main" index={2} className="mt-12" />
            </div>

            <aside className="lg:sticky lg:top-4 lg:self-start">
              <EditorialSection lang={session.lang} edition={edition} />
              {blogCategory && <BlogSection category={blogCategory} lang={session.lang} edition={edition} />}
              <AdSlot slot="home_side" edition={edition} className="mt-6" />
              <OpinionSection lang={session.lang} edition={edition} />
            </aside>
          </div>

          {(wideCategories.length > 0 || latestMedia.length > 0 || photoSection) && (
            <div className="mt-16">
              {wideCategories.map((category) => (
                <Fragment key={category.id}>
                  <CategoryRow category={category} lang={session.lang} edition={edition} columns={4} />
                  {category.slug === "entertainment" && photoSection}
                </Fragment>
              ))}
              {!hasEntertainment && photoSection}

              {latestMedia.length > 0 && (
                <section className="mt-16 first:mt-0">
                  <div className="mb-6 flex items-center justify-between border-b-2 border-brand pb-2">
                    <h2 className="text-xl font-extrabold tracking-wide text-neutral-900 uppercase sm:text-2xl">
                      🎙️ {pickBilingual('Podcasts & Videos', 'पडकास्ट तथा भिडियो', session.lang)}
                    </h2>
                    <Link href={editionHref(edition, '/media')} className="text-sm font-semibold text-brand hover:underline">
                      {pickBilingual('See all', 'सबै हेर्नुहोस्', session.lang)}
                    </Link>
                  </div>
                  <MediaSlider items={latestMedia} lang={session.lang} edition={edition} />
                </section>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
