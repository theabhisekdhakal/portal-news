import { getCategories, getPublicArticles } from "@/features/news/api";
import type { CategoryTree, NewsListItem } from "@/features/news/types";
import { counterpartSlugs } from "@/lib/category-seo";
import { EDITIONS, editionHref, otherEdition, type Edition } from "@/lib/edition";
import { safely } from "@/lib/safe";
import { absoluteUrl, bothEditions, shareImageUrl } from "@/lib/seo";
import { escapeXml, xmlResponse } from "@/lib/xml";

// Built per request from the API, never at build time (there's no Django in
// CI); the API reads underneath are cached (features/news/api.ts).
export const dynamic = "force-dynamic";

/** Edition pages that aren't news listings but are worth finding. Trending /
 * recommended are per-reader rankings, so they stay out. */
const STATIC_PAGES = ["/", "/calendar", "/rashifal", "/media", "/photo-of-the-day", "/about", "/contact", "/team"];

/** 100 stories a page — up to 5,000 per edition, well under the 50,000 URLs
 * one sitemap file may hold. */
const MAX_FEED_PAGES = 50;

interface SitemapEntry {
  url: string;
  lastModified?: Date;
  changeFrequency: "always" | "hourly" | "daily" | "weekly";
  priority: number;
  languages?: Record<string, string>;
  image?: string;
}

/** hreflang alternates for a sitemap entry: `en`, `ne` and `x-default` (English). */
function languages(paths: Partial<Record<Edition, string>>) {
  const entries: Record<string, string> = {};
  if (paths.en) entries.en = absoluteUrl(paths.en);
  if (paths.np) entries.ne = absoluteUrl(paths.np);
  if (paths.en && paths.np) entries["x-default"] = absoluteUrl(paths.en);
  return entries;
}

function flatten(categories: CategoryTree[]): { slug: string }[] {
  return categories.flatMap((top) => [top, ...top.children]);
}

/** When the newest of these (newest-first) stories was published. */
function latest(articles: NewsListItem[]): Date | undefined {
  const first = articles.find((a) => a.published_at);
  return first?.published_at ? new Date(first.published_at) : undefined;
}

/** Next's `MetadataRoute.Sitemap` writes values into the XML unescaped, so this
 * file is a route handler: every value goes through `escapeXml` here. */
function renderEntry({ url, lastModified, changeFrequency, priority, languages: alternates, image }: SitemapEntry): string {
  const lines = [
    `<loc>${escapeXml(url)}</loc>`,
    ...Object.entries(alternates ?? {}).map(
      ([language, href]) => `<xhtml:link rel="alternate" hreflang="${escapeXml(language)}" href="${escapeXml(href)}" />`,
    ),
    ...(image ? [`<image:image><image:loc>${escapeXml(image)}</image:loc></image:image>`] : []),
    ...(lastModified ? [`<lastmod>${lastModified.toISOString()}</lastmod>`] : []),
    `<changefreq>${changeFrequency}</changefreq>`,
    `<priority>${priority}</priority>`,
  ];
  return `<url>\n${lines.join("\n")}\n</url>`;
}

/** /sitemap.xml: both editions' homepages and service pages, every category
 * page and every published story the public API lists. */
export async function GET() {
  const [categories, articles] = await Promise.all([
    Promise.all(EDITIONS.map((edition) => safely(getCategories(edition), [] as CategoryTree[]))),
    Promise.all(EDITIONS.map((edition) => safely(getPublicArticles(edition, MAX_FEED_PAGES), [] as NewsListItem[]))),
  ]);
  const categoriesOf = (edition: Edition) => flatten(categories[EDITIONS.indexOf(edition)]);
  const articlesOf = (edition: Edition) => articles[EDITIONS.indexOf(edition)];

  const entries: SitemapEntry[] = [];

  for (const edition of EDITIONS) {
    const other = otherEdition(edition);

    for (const page of STATIC_PAGES) {
      const paths = bothEditions(page);
      entries.push({
        url: absoluteUrl(paths[edition]),
        lastModified: page === "/" ? latest(articlesOf(edition)) : undefined,
        changeFrequency: page === "/" ? "always" : "weekly",
        priority: page === "/" ? 1 : 0.5,
        languages: languages(paths),
      });
    }

    const otherSlugs = new Set(categoriesOf(other).map((c) => c.slug));
    for (const category of categoriesOf(edition)) {
      const path = editionHref(edition, `/category/${category.slug}`);
      const twin = counterpartSlugs(category.slug).find((slug) => otherSlugs.has(slug));
      entries.push({
        url: absoluteUrl(path),
        lastModified: latest(articlesOf(edition).filter((a) => a.category.slug === category.slug)),
        changeFrequency: "hourly",
        priority: 0.8,
        languages: languages({
          [edition]: path,
          ...(twin ? { [other]: editionHref(other, `/category/${twin}`) } : {}),
        }),
      });
    }

    for (const article of articlesOf(edition)) {
      entries.push({
        url: absoluteUrl(editionHref(edition, `/news/${article.slug}`)),
        lastModified: article.published_at ? new Date(article.published_at) : undefined,
        changeFrequency: "daily",
        priority: 0.7,
        image: article.cover_image ? shareImageUrl(article.cover_image) : undefined,
      });
    }
  }

  return xmlResponse(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.map(renderEntry).join("\n")}
</urlset>
`);
}
