import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/config";
import { EDITIONS } from "@/lib/edition";

/** Per-reader and newsroom pages — no search value, and each also carries a
 * noindex tag (lib/seo.ts NOINDEX) in case a link to one gets crawled anyway. */
const PRIVATE_PATHS = ["/login", "/register", "/me", "/settings", "/dashboard"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/api/",
        // Legacy unprefixed URLs (they only redirect, or are the superadmin
        // dashboard) and both editions' copies.
        ...PRIVATE_PATHS,
        ...EDITIONS.flatMap((edition) => PRIVATE_PATHS.map((path) => `/${edition}${path}`)),
      ],
    },
    sitemap: [`${SITE_URL}/sitemap.xml`, `${SITE_URL}/news-sitemap.xml`],
  };
}
