import { ArticleBody } from "@/components/news/ArticleBody";
import { Subheading } from "@/components/news/Subheading";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { AdSlot } from "@/components/ads/AdSlot";
import { BlogSection } from "@/components/news/BlogSection";
import { CategoryRow } from "@/components/news/CategoryRow";
import { CoverPlaceholder } from "@/components/news/CoverPlaceholder";
import { CommentForm } from "@/components/news/CommentForm";
import { FollowStoryButton } from "@/components/news/FollowStoryButton";
import { GapFillerNews } from "@/components/news/GapFillerNews";
import { OpinionSection } from "@/components/news/OpinionSection";
import { RankedSidebarList } from "@/components/news/RankedSidebarList";
import { ScopeBadge } from "@/components/news/ScopeBadge";
import { ShareButtons } from "@/components/news/ShareButtons";
import { JsonLd } from "@/components/seo/JsonLd";
import { addComment } from "@/features/news/actions";
import { getCategories, getComments, getNewsBySlug, getNewsFeed } from "@/features/news/api";
import { pickOnePerCategory, rankByViews, sortByLatest } from "@/features/news/client-ranking";
import { ApiError } from "@/lib/api-client";
import { DEFAULT_SHARE_IMAGE, SITE_URL } from "@/lib/config";
import {
  authorDisplayName,
  formatCount,
  formatPublishedDateTime,
  formatRelativeTime,
  pickBilingual,
  plainExcerpt,
  plural,
  splitParagraphs,
} from "@/lib/format";
import { editionHref, langForEdition, type Edition } from "@/lib/edition";
import { safely } from "@/lib/safe";
import {
  absoluteUrl,
  breadcrumbJsonLd,
  contentLanguage,
  homeCrumb,
  NOINDEX,
  pageAlternates,
  publisherRef,
  shareImageUrl,
  socialMetadata,
} from "@/lib/seo";
import { getSession } from "@/lib/session";
import type { Paginated } from "@/types/api";
import type { Comment, NewsDetail, NewsListItem } from "@/features/news/types";
import type { Metadata } from "next";

const EMPTY_COMMENTS: Paginated<Comment> = { count: 0, next: null, previous: null, results: [] };
const EMPTY_FEED: Paginated<NewsListItem> = { count: 0, next: null, previous: null, results: [] };
// Which category rows appear below "Related News", by the article's category.
// Each row lists slug aliases: the Nepali edition's politics ('rajniti') and
// sports ('khelkud') slugs predate the shared English ones.
const POLITICS = ["politics", "rajniti"];
const HARD_NEWS_ROWS = [POLITICS, ["national"], ["world"]];
const MORE_NEWS_ROWS: { for: string[]; rows: string[][] }[] = [
  { for: POLITICS, rows: [["national"], ["world"], ["business"]] },
  { for: ["national"], rows: [POLITICS, ["health"], ["society"]] },
  { for: ["world"], rows: [["business"], ["education"], ["sports", "khelkud"]] },
  { for: ["business", "health", "sports", "khelkud", "technology", "education", "society"], rows: HARD_NEWS_ROWS },
];

function moreNewsRowsFor(categorySlug: string): string[][] {
  return MORE_NEWS_ROWS.find((entry) => entry.for.includes(categorySlug))?.rows ?? [];
}

/** One Django retrieve per page view — generateMetadata and the page share
 * it, so a visit counts as exactly one view. */
const fetchArticle = cache(async (slug: string, edition: Edition) => {
  const session = await getSession(edition);
  return getNewsBySlug(slug, edition, session.accessToken);
});

async function loadArticle(slug: string, edition: Edition) {
  try {
    return await fetchArticle(slug, edition);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
}

/** Meta descriptions get cut off around here in search results. */
const DESCRIPTION_LENGTH = 155;

/** What search engines and share previews see of an article, in its edition's
 * language — shared by generateMetadata and the page's JSON-LD block. */
function seoFields(article: NewsDetail, edition: Edition) {
  const lang = langForEdition(edition);
  const title = pickBilingual(article.title, article.title_np, lang);
  return {
    title,
    // A headline-only breaking story has no body yet: no description, so the
    // edition's site-wide one from its layout applies.
    // The reporter's own subheading is the story's summary; the body's opening
    // stands in for articles without one.
    description:
      plainExcerpt(pickBilingual(article.subheading, article.subheading_np, lang) || pickBilingual(article.body, article.body_np, lang), DESCRIPTION_LENGTH) ||
      undefined,
    path: editionHref(edition, `/news/${article.slug}`),
    image: article.cover_image ? shareImageUrl(article.cover_image) : undefined,
    author: authorDisplayName(article.author, lang),
    section: pickBilingual(article.category.name, article.category.name_np, lang),
  };
}

export async function generateMetadata({ params }: { params: Promise<{ edition: Edition; slug: string }> }): Promise<Metadata> {
  const { edition, slug } = await params;
  const article = await safely(fetchArticle(slug, edition), null);
  if (!article) return { title: pickBilingual("Article not found", "समाचार फेला परेन", edition), robots: NOINDEX };

  const { title, description, path, image, author, section } = seoFields(article, edition);
  // Canonical only, no hreflang: an edition's articles are written separately
  // and the API links no article to a counterpart in the other edition, so
  // there is no "same article" to point at (a matching slug is a coincidence).
  return {
    title,
    description,
    alternates: pageAlternates(edition, { [edition]: path }),
    ...socialMetadata({
      edition,
      title,
      description,
      path,
      image,
      article: {
        publishedTime: article.published_at ?? undefined,
        modifiedTime: article.updated_at,
        authors: [author],
        section,
      },
    }),
    // A reporter previewing their own draft must not get it indexed.
    robots: article.status === "published" ? undefined : NOINDEX,
  };
}

export default async function NewsDetailPage({ params }: { params: Promise<{ edition: Edition; slug: string }> }) {
  const { edition, slug } = await params;
  const href = (path: string) => editionHref(edition, path);
  const session = await getSession(edition);

  const [article, comments] = await Promise.all([
    loadArticle(slug, edition),
    safely(getComments(slug, edition), EMPTY_COMMENTS),
  ]);

  const relatedFeed = await safely(getNewsFeed({ edition, category: article.category.id, page_size: 20 }), EMPTY_FEED);
  // "Related" only ever shows the article's own category (an editorial shows
  // other editorials, sports shows sports) — never backfilled from other
  // categories. A thin category just shows fewer cards, or none.
  const related = sortByLatest(relatedFeed.results.filter((a) => a.slug !== article.slug)).slice(0, 4);

  const isEditorial = article.category.slug === 'editorial';

  // Sidebar "Trending News" appears only on an editorial: the site-wide
  // most-viewed stories (any category), minus the one being read. Other
  // categories' detail pages skip the fetch and show no trending list.
  const trendingFeed = isEditorial
    ? await safely(getNewsFeed({ edition, ward: session.wardId, page_size: 20, accessToken: session.accessToken }), EMPTY_FEED)
    : EMPTY_FEED;
  const trending = rankByViews(trendingFeed.results.filter((a) => a.slug !== article.slug)).slice(0, 5);

  // Every other category's detail page instead gets "Trending News" between the
  // ad and opinion: the most-viewed story of each category, one per category,
  // from the latest 100 (no `?ordering=-views` on the backend yet), six at most.
  const categoryTrendingFeed = isEditorial
    ? EMPTY_FEED
    : await safely(getNewsFeed({ edition, ward: session.wardId, page_size: 100, accessToken: session.accessToken }), EMPTY_FEED);
  const topPerCategory = pickOnePerCategory(rankByViews(categoryTrendingFeed.results.filter((a) => a.slug !== article.slug)));
  const trendingPerCategory = topPerCategory.slice(0, 6);

  // "More News" filling the article column's gap beside the sidebar: the
  // latest stories from the feed already fetched above, minus anything this
  // page shows elsewhere. GapFillerNews shows only as many as fit.
  const shownIds = new Set([article.id, ...[...related, ...trending, ...topPerCategory].map((a) => a.id)]);
  const gapFiller = sortByLatest(
    (isEditorial ? trendingFeed : categoryTrendingFeed).results.filter((a) => !shownIds.has(a.id)),
  ).slice(0, 40);

  const categories = await safely(getCategories(edition), []);
  const blogCategory = categories.find((c) => c.slug === "blog");
  // Below "Related News", some categories also get homepage-style rows of
  // other categories (see MORE_NEWS_ROWS); the rest get none.
  const moreNewsCategories = moreNewsRowsFor(article.category.slug).flatMap(
    (slugs) => categories.find((c) => slugs.includes(c.slug)) ?? [],
  );

  const addCommentForArticle = addComment.bind(null, edition, slug);
  const title = pickBilingual(article.title, article.title_np, session.lang);
  const body = pickBilingual(article.body, article.body_np, session.lang);
  const t = (en: string, np: string) => pickBilingual(en, np, session.lang);
  const isFollowing = session.followedSlugs.includes(article.slug);
  // Same name as every card (authorDisplayName): the reporter, or the site for
  // a superadmin's story. "Editor-In-Chief" is shown only on an editorial by a
  // superadmin; elsewhere a superadmin gets no title, and a reporter gets
  // their own designation.
  const authorName = authorDisplayName(article.author, session.lang);
  const authorTitle = article.author.is_superadmin
    ? isEditorial
      ? pickBilingual('Editor-In-Chief', 'प्रधान सम्पादक', session.lang)
      : undefined
    : article.reporter_profile?.designation;
  // Reporter's profile photo (now required for new reporters), else their account avatar.
  // A site-credited story shows no one's photo — just the name's initial.
  const reporterPhoto = article.author.is_superadmin ? null : (article.reporter_profile?.photo ?? article.author.avatar);

  const seo = seoFields(article, edition);
  const publisher = publisherRef();
  const pageUrl = absoluteUrl(seo.path);
  const categoryPath = href(`/category/${article.category.slug}`);
  const jsonLd = [
    {
      "@type": "NewsArticle",
      // Google allows 110 characters; a longer headline fails the Rich Results Test.
      headline: seo.title.length > 110 ? `${seo.title.slice(0, 109)}…` : seo.title,
      description: seo.description,
      image: [seo.image ?? absoluteUrl(DEFAULT_SHARE_IMAGE.path)],
      datePublished: article.published_at ?? article.created_at,
      dateModified: article.updated_at,
      // A superadmin's article is credited to the site itself (authorDisplayName).
      author: [
        article.author.is_superadmin
          ? publisher
          : {
              "@type": "Person",
              name: seo.author,
              ...(article.reporter_profile?.designation ? { jobTitle: article.reporter_profile.designation } : {}),
              worksFor: { "@id": publisher["@id"] },
            },
      ],
      publisher,
      mainEntityOfPage: { "@type": "WebPage", "@id": pageUrl },
      url: pageUrl,
      inLanguage: contentLanguage(edition),
      articleSection: seo.section,
      keywords: article.tags.length > 0 ? article.tags.map((tag) => tag.name).join(", ") : undefined,
      isAccessibleForFree: true,
    },
    breadcrumbJsonLd([homeCrumb(edition), { name: seo.section, path: categoryPath }, { name: seo.title, path: seo.path }]),
  ];

  return (
    <div className="full-bleed px-4 sm:px-6 lg:px-10 xl:px-14">
    <JsonLd data={jsonLd} />
    {/* Title and cover image span the full width so the sidebar (ad, editorial,
        opinion, blog) starts below the image; the whole page scrolls as one. */}
    <header className="mb-4">
      <div className="mb-3 flex flex-wrap items-center justify-center gap-2 text-xs">
        {/* An editorial has no scope, and its tag matches the homepage's
            Editorial banner (NewsBannerCard's `label`). */}
        {isEditorial ? (
          <span className="rounded-sm bg-brand px-5 py-2 text-base font-bold tracking-wide text-white uppercase sm:text-xl">
            {pickBilingual('Editorial', 'सम्पादकीय', session.lang)}
          </span>
        ) : (
          <>
            <ScopeBadge scope={article.scope_level} />
            <Link
              href={href(`/category/${article.category.slug}`)}
              className="font-semibold tracking-wide text-brand uppercase hover:underline"
            >
              {pickBilingual(article.category.name, article.category.name_np, session.lang)}
            </Link>
            <span aria-hidden className="text-neutral-400">·</span>
            <time dateTime={article.published_at ?? undefined} className="text-neutral-500">
              {formatRelativeTime(article.published_at, session.lang)}
            </time>
          </>
        )}
      </div>

      <h1 className="mx-auto max-w-6xl text-center text-xl leading-snug font-bold sm:leading-tight text-neutral-950 sm:text-3xl lg:text-4xl dark:text-white">{title}</h1>
      <Subheading
        article={article}
        lang={session.lang}
        className="mx-auto mt-3 max-w-4xl text-center text-lg leading-relaxed sm:text-xl"
      />

      {article.cover_image && (
        <div className="relative mx-auto mt-4 aspect-video w-full max-w-6xl overflow-hidden rounded-lg bg-neutral-100">
          <Image src={article.cover_image} alt={title} fill sizes="(min-width: 1152px) 1152px, 100vw" className="object-cover" priority />
        </div>
      )}
    </header>

    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_360px] lg:gap-14">
    <article className="flex min-w-0 flex-col">
      {/* Byline: who published it (photo, name, and "Editor-In-Chief" for a
          superadmin's editorial or the reporter's designation) and exactly when — then
          the article itself. */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-y border-neutral-200 py-3">
        <div className="flex items-center gap-3">
          {reporterPhoto ? (
            <Image
              src={reporterPhoto}
              alt={authorName}
              width={48}
              height={48}
              className="h-12 w-12 shrink-0 rounded-full object-cover"
            />
          ) : (
            <span
              aria-hidden
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand text-lg font-bold text-white"
            >
              {authorName.charAt(0).toUpperCase()}
            </span>
          )}
          <div className="leading-tight">
            <p className="text-base font-semibold text-neutral-900">{authorName}</p>
            {authorTitle && <p className="text-sm text-neutral-500">{authorTitle}</p>}
          </div>
        </div>
        <p className="text-sm text-neutral-500">
          {t('Published', 'प्रकाशित')}:{" "}
          <time dateTime={article.published_at ?? undefined} className="font-medium text-neutral-700">
            {formatPublishedDateTime(article.published_at, session.lang)}
          </time>
          {" · "}
          {formatCount(article.views, session.lang)} {plural(article.views, 'view', 'views', session.lang, 'भ्युज')}
        </p>
      </div>

      <div className="mt-6 flex max-w-none flex-col gap-5 text-justify text-base font-normal leading-7 tracking-normal text-neutral-800 sm:gap-8 sm:text-lg sm:leading-10 sm:tracking-wide sm:[word-spacing:0.15em]">
        <ArticleBody paragraphs={splitParagraphs(body)} images={article.images} lang={session.lang} title={title} />
        {/* A breaking headline is published before its details are written:
            the reader can follow it (cookie, no login) and the home page's
            "Stories you follow" strip links straight here once they're out. */}
        {!body.trim() && (
          <div className="flex flex-col items-center gap-3 rounded-md border border-brand/30 bg-brand/5 p-4 text-center">
            <p className="text-base font-semibold text-brand">
              {t('Breaking news — full details coming soon.', 'ताजा खबर — विस्तृत विवरण छिट्टै आउँदैछ।')}
            </p>
            <p className="text-sm leading-6 tracking-normal text-neutral-600">
              {isFollowing
                ? t("You're following this story — it will show \"Read full story\" on the home page once the details are published.", 'तपाईं यो समाचार फलो गर्दै हुनुहुन्छ — विवरण प्रकाशित भएपछि गृहपृष्ठमा "पूरा पढ्नुहोस्" देखिनेछ।')
                : t('Follow it to read the full story as soon as the details are published.', 'विस्तृत विवरण प्रकाशित हुनेबित्तिकै पढ्न यो समाचार फलो गर्नुहोस्।')}
            </p>
            <FollowStoryButton edition={edition} slug={article.slug} following={isFollowing} lang={session.lang} />
          </div>
        )}
        {/* The details of a story the reader followed are out — they're reading them now. */}
        {body.trim() && isFollowing && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-brand/30 bg-brand/5 p-4 text-sm leading-6 tracking-normal">
            <p className="font-semibold text-brand">
              {t('Follow-up: the full details of the breaking story you followed.', 'फलो-अप: तपाईंले फलो गरेको ताजा खबरको पूरा विवरण।')}
            </p>
            <FollowStoryButton edition={edition} slug={article.slug} following lang={session.lang} />
          </div>
        )}
      </div>

      <div className="mt-8 border-t border-neutral-200 pt-6 dark:border-neutral-800">
        <ShareButtons
          url={`${SITE_URL}${editionHref(edition, `/news/${article.slug}`)}`}
          title={pickBilingual(article.title, article.title_np, session.lang)}
          lang={session.lang}
        />
      </div>

      <AdSlot slot="article_inline" edition={edition} size="compact" className="mx-auto mt-8 w-full max-w-5xl" />

      {article.tags.length > 0 && (
        <div className="mt-6 flex flex-wrap gap-2">
          {article.tags.map((tag) => (
            <span key={tag.id} className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-neutral-600">
              #{tag.name}
            </span>
          ))}
        </div>
      )}

      <section className="mt-6 border-t border-neutral-200 pt-4 sm:mt-10 sm:pt-6">
        <h2 className="text-lg font-semibold">
          {t('Comments', 'प्रतिक्रियाहरू')} ({comments.count})
        </h2>
        {comments.results.length > 0 && (
          <ul className="mt-2 flex flex-col gap-3 sm:mt-4 sm:gap-4">
            {comments.results.map((comment) => (
              <li key={comment.id} className="text-base">
                <p className="font-medium text-neutral-800">{comment.user.full_name}</p>
                <p className="text-neutral-600">{comment.body}</p>
              </li>
            ))}
          </ul>
        )}

        {session.isAuthenticated ? (
          <CommentForm action={addCommentForArticle} lang={session.lang} />
        ) : (
          <p className="mt-2 text-sm text-neutral-500 sm:mt-4">
            <Link href={href('/login')} className="font-medium text-brand hover:underline">
              {t('Log in', 'लग इन')}
            </Link>{" "}
            {t('to leave a comment.', 'प्रतिक्रिया दिन।')}
          </p>
        )}
      </section>

      <AdSlot slot="article_bottom" edition={edition} size="compact" className="mx-auto mt-8 w-full max-w-5xl" />

      <GapFillerNews items={gapFiller} lang={session.lang} edition={edition} />
    </article>

      <aside className="min-w-0 [&>section:first-child]:mt-4">
        {isEditorial && (
          <RankedSidebarList title={t("Trending News", "ट्रेन्डिङ समाचार")} items={trending} lang={session.lang} edition={edition} />
        )}
        <AdSlot slot="home_side" edition={edition} />
        {!isEditorial && (
          <RankedSidebarList title={t("Trending News", "ट्रेन्डिङ समाचार")} items={trendingPerCategory} lang={session.lang} edition={edition} showCategory />
        )}
        <OpinionSection lang={session.lang} edition={edition} search={article.category.name} />
        {blogCategory && <BlogSection category={blogCategory} lang={session.lang} edition={edition} search={article.category.name} />}
      </aside>
    </div>

    {related.length > 0 && (
      <section className="mt-6 border-t border-neutral-200 pt-4 sm:mt-10 sm:pt-6">
        <h2 className="mb-3 text-lg font-extrabold underline sm:mb-4 sm:text-2xl">
          {t('Related News', 'सम्बन्धित समाचार')}
        </h2>
        <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:gap-x-6 sm:gap-y-8 lg:grid-cols-4">
          {related.map((item) => (
            <Link key={item.id} href={href(`/news/${item.slug}`)} className="group block">
              <div className="relative aspect-video w-full overflow-hidden rounded-md bg-neutral-100">
                {item.cover_image ? (
                  <Image
                    src={item.cover_image}
                    alt={item.title}
                    fill
                    sizes="(min-width: 1024px) 25vw, 50vw"
                    className="object-cover"
                  />
                ) : (
                  <CoverPlaceholder categorySlug={item.category.slug} />
                )}
              </div>
              <h3 className="mt-2 line-clamp-2 text-sm leading-snug font-semibold sm:mt-3 sm:text-base text-neutral-900 transition-colors group-hover:text-brand group-hover:underline">
                {pickBilingual(item.title, item.title_np, session.lang)}
              </h3>
              <p className="mt-1 text-xs text-neutral-500">{formatRelativeTime(item.published_at, session.lang)}</p>
            </Link>
          ))}
        </div>
      </section>
    )}

    {moreNewsCategories.length > 0 && (
      <div className="mt-8 sm:mt-16">
        {moreNewsCategories.map((category) => (
          <CategoryRow key={category.id} category={category} lang={session.lang} edition={edition} columns={4} excludeIds={[article.id]} compact />
        ))}
      </div>
    )}
    </div>
  );
}
