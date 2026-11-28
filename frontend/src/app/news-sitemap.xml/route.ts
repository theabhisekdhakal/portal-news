import { getPublicArticles } from "@/features/news/api";
import type { NewsListItem } from "@/features/news/types";
import { EDITIONS, editionHref, type Edition } from "@/lib/edition";
import { pickBilingual, siteName } from "@/lib/format";
import { getBranding } from "@/features/feedback/branding";
import { safely } from "@/lib/safe";
import { absoluteUrl, contentLanguage } from "@/lib/seo";
import { escapeXml, xmlResponse } from "@/lib/xml";

// Built per request from the API (see app/sitemap.xml/route.ts).
export const dynamic = "force-dynamic";

/** Google News only reads stories from the last two days, at most 1,000 a file. */
const WINDOW_MS = 48 * 60 * 60 * 1000;
const MAX_URLS = 1000;

function entry(article: NewsListItem, publishedAt: string, edition: Edition): string {
  return `  <url>
    <loc>${escapeXml(absoluteUrl(editionHref(edition, `/news/${article.slug}`)))}</loc>
    <news:news>
      <news:publication>
        <news:name>${escapeXml(siteName(edition))}</news:name>
        <news:language>${escapeXml(contentLanguage(edition))}</news:language>
      </news:publication>
      <news:publication_date>${new Date(publishedAt).toISOString()}</news:publication_date>
      <news:title>${escapeXml(pickBilingual(article.title, article.title_np, edition))}</news:title>
    </news:news>
  </url>`;
}

/** /news-sitemap.xml — a Google News sitemap
 * (https://developers.google.com/search/docs/crawling-indexing/sitemaps/news-sitemap)
 * of both editions' stories published in the last 48 hours. */
export async function GET() {
  await getBranding(); // the superadmin-set site name, for siteName()
  const cutoff = Date.now() - WINDOW_MS;
  const perEdition = await Promise.all(
    EDITIONS.map(async (edition) => {
      // Newest first, so the first few pages already span 48 hours.
      const articles = await safely(getPublicArticles(edition, 5), [] as NewsListItem[]);
      return articles.flatMap((article) =>
        article.published_at && new Date(article.published_at).getTime() >= cutoff
          ? [entry(article, article.published_at, edition)]
          : [],
      );
    }),
  );

  return xmlResponse(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${perEdition.flat().slice(0, MAX_URLS).join("\n")}
</urlset>
`);
}
