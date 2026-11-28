import { getPublicArticles } from "@/features/news/api";
import type { NewsListItem } from "@/features/news/types";
import { SITE_LOGO } from "@/lib/config";
import { editionHref, isEdition, type Edition } from "@/lib/edition";
import { authorDisplayName, pickBilingual, siteName } from "@/lib/format";
import { getBranding } from "@/features/feedback/branding";
import { safely } from "@/lib/safe";
import { absoluteUrl, contentLanguage, shareImageUrl, siteDescription } from "@/lib/seo";
import { escapeXml, xmlResponse } from "@/lib/xml";

// Built per request from the API (see app/sitemap.xml/route.ts).
export const dynamic = "force-dynamic";

const ITEMS = 50;

function item(article: NewsListItem, edition: Edition): string {
  const link = absoluteUrl(editionHref(edition, `/news/${article.slug}`));
  const description = pickBilingual(article.excerpt, article.excerpt_np, edition);
  const lines = [
    `<title>${escapeXml(pickBilingual(article.title, article.title_np, edition))}</title>`,
    `<link>${escapeXml(link)}</link>`,
    `<guid isPermaLink="true">${escapeXml(link)}</guid>`,
    article.published_at && `<pubDate>${new Date(article.published_at).toUTCString()}</pubDate>`,
    `<dc:creator>${escapeXml(authorDisplayName(article.author, edition))}</dc:creator>`,
    `<category>${escapeXml(pickBilingual(article.category.name, article.category.name_np, edition))}</category>`,
    description && `<description>${escapeXml(description)}</description>`,
    article.cover_image && `<media:content url="${escapeXml(shareImageUrl(article.cover_image))}" medium="image" />`,
  ].filter(Boolean);
  return `    <item>\n${lines.map((line) => `      ${line}`).join("\n")}\n    </item>`;
}

/** The edition's latest stories as RSS 2.0 — /en/rss.xml and /np/rss.xml. */
export async function GET(_request: Request, { params }: { params: Promise<{ edition: string }> }) {
  await getBranding(); // the superadmin-set site name, for siteName()
  const { edition } = await params;
  if (!isEdition(edition)) return new Response("Not found", { status: 404 });

  const articles = (await safely(getPublicArticles(edition, 1), [] as NewsListItem[])).slice(0, ITEMS);
  const name = escapeXml(siteName(edition));
  const home = escapeXml(absoluteUrl(`/${edition}`));
  const newest = articles.find((a) => a.published_at)?.published_at;

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>${name}</title>
    <link>${home}</link>
    <description>${escapeXml(siteDescription(edition))}</description>
    <language>${contentLanguage(edition)}</language>
    <atom:link href="${escapeXml(absoluteUrl(editionHref(edition, "/rss.xml")))}" rel="self" type="application/rss+xml" />
    <image>
      <url>${escapeXml(absoluteUrl(SITE_LOGO.path))}</url>
      <title>${name}</title>
      <link>${home}</link>
    </image>${newest ? `\n    <lastBuildDate>${new Date(newest).toUTCString()}</lastBuildDate>` : ""}
${articles.map((article) => item(article, edition)).join("\n")}
  </channel>
</rss>
`;
  return xmlResponse(body, "application/rss+xml");
}
