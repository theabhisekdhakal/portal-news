import 'server-only';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { DEFAULT_SHARE_IMAGE, PATHNAME_HEADER, SITE_LOGO, SITE_URL, SOCIAL_LINKS } from './config';

// Superadmin-set social links (Company details); getBranding() sets them, the
// bundled ones stand in until then — like siteName() in format.ts.
let socialLinks = SOCIAL_LINKS;

/** Called only by getBranding(). Blank links are dropped from the structured data. */
export function setSocialLinks(links: typeof SOCIAL_LINKS) {
  socialLinks = links;
}
import { editionHref, EDITIONS, isEdition, type Edition } from './edition';
import { pickBilingual, siteName } from './format';

/** Absolute URL on this site for a root-relative path — for JSON-LD, which
 * (unlike `Metadata` fields) doesn't get `metadataBase` applied. */
export function absoluteUrl(path: string): string {
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

/** Public URL for a Django media image (cover, avatar) in sitemaps, feeds,
 * share previews and JSON-LD. Django builds media URLs from the host Next.js
 * called it on — the private API_BASE_URL host (127.0.0.1,
 * host.docker.internal) — which crawlers can't reach, so only the path is kept
 * and put on SITE_URL, whose origin serves /media/ directly. */
export function shareImageUrl(src: string): string {
  return absoluteUrl(new URL(src, SITE_URL).pathname);
}

/** og:locale for an edition. */
export function ogLocale(edition: Edition): string {
  return edition === 'np' ? 'ne_NP' : 'en_US';
}

/** BCP 47 language tag of an edition's content (schema.org `inLanguage`,
 * `<html lang>`, hreflang). The Nepali edition lives at /np but its language
 * is `ne` — `np` isn't a language code. */
export function contentLanguage(edition: Edition): string {
  return edition === 'np' ? 'ne' : 'en';
}

export async function requestPathname(): Promise<string> {
  return (await headers()).get(PATHNAME_HEADER) ?? '/';
}

/** The edition a pathname belongs to (`/np/...` -> `np`), or null for the
 * edition-less routes (`/admin/*`, `/dashboard/superadmin/*`). */
export function editionOfPath(pathname: string): Edition | null {
  const first = pathname.split('/')[1] ?? '';
  return isEdition(first) ? first : null;
}

/** For pages that must never be in search results: login/register, a
 * reader's own account and settings, dashboards, search results. */
export const NOINDEX: Metadata['robots'] = { index: false, follow: true };

/** Homepage `<title>` (used as-is, not through the `%s | Nepali Awaz` template). */
export function homeTitle(edition: Edition): string {
  return pickBilingual(
    `${siteName('en')} — Latest News from Nepal`,
    `${siteName('np')} — नेपालका ताजा समाचार`,
    edition,
  );
}

/** The homepage's meta description — and the fallback for pages with none of their own. */
export function siteDescription(edition: Edition): string {
  return pickBilingual(
    `${siteName('en')} brings the latest news from Nepal — politics, national, business, sports, entertainment and more, from your ward to the world.`,
    `${siteName('np')} — राजनीति, राष्ट्रिय, अर्थ, खेलकुद, मनोरञ्जनलगायत नेपालका ताजा समाचार, तपाईंको वडादेखि विश्वसम्म।`,
    edition,
  );
}

/** `<link rel="alternate" type="application/rss+xml">` for an edition's feed. */
function rssAlternate(edition: Edition) {
  return { 'application/rss+xml': [{ url: editionHref(edition, '/rss.xml'), title: siteName(edition) }] };
}

/**
 * Canonical + hreflang for a page. `paths` holds the page's root-relative
 * path in each edition it exists in; hreflang is only emitted when both do
 * (`en` -> /en/..., `ne` -> /np/..., `x-default` -> the English one).
 * `canonical` defaults to this edition's path (pass one to add e.g. `?page=2`).
 */
export function pageAlternates(
  edition: Edition,
  paths: Partial<Record<Edition, string>>,
  canonical = paths[edition],
): NonNullable<Metadata['alternates']> {
  const languages =
    paths.en && paths.np ? { en: paths.en, ne: paths.np, 'x-default': paths.en } : undefined;
  return { canonical, languages, types: rssAlternate(edition) };
}

/** `editionHref`, except the homepage is `/en`, not `/en/` (which only
 * redirects to `/en`) — canonical URLs must be the final URL. */
export function editionPath(edition: Edition, rest: string): string {
  return rest === '' || rest === '/' ? `/${edition}` : editionHref(edition, rest);
}

/** The same page in both editions: `/en/<rest>` and `/np/<rest>`. */
export function bothEditions(rest: string): Record<Edition, string> {
  return { en: editionPath('en', rest), np: editionPath('np', rest) };
}

interface SocialInput {
  edition: Edition;
  title: string;
  description?: string;
  path: string;
  /** Absolute URL of the page's own image; the site share card otherwise. */
  image?: string;
  imageAlt?: string;
  article?: {
    publishedTime?: string;
    modifiedTime?: string;
    authors?: string[];
    section?: string;
  };
}

/** Open Graph + Twitter card tags. A page's `openGraph` replaces its
 * layout's wholesale (Next.js merges metadata one key deep), so every page
 * builds the full set through here rather than relying on inheritance. */
export function socialMetadata({ edition, title, description, path, image, imageAlt, article }: SocialInput): Pick<Metadata, 'openGraph' | 'twitter'> {
  // Django sends no image dimensions, so they are left for crawlers to read.
  const images = image
    ? [{ url: image, alt: imageAlt ?? title }]
    : [{ url: DEFAULT_SHARE_IMAGE.path, width: DEFAULT_SHARE_IMAGE.width, height: DEFAULT_SHARE_IMAGE.height, alt: siteName(edition) }];
  const common = {
    title,
    description,
    url: path,
    siteName: siteName(edition),
    locale: ogLocale(edition),
    alternateLocale: EDITIONS.filter((e) => e !== edition).map(ogLocale),
    images,
  };
  return {
    openGraph: article ? { ...common, type: 'article', ...article } : { ...common, type: 'website' },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: images.map((i) => i.url),
      site: twitterHandle(),
    },
  };
}

function twitterHandle(): string | undefined {
  const handle = socialLinks.twitter.match(/(?:x|twitter)\.com\/([A-Za-z0-9_]+)/)?.[1];
  return handle ? `@${handle}` : undefined;
}

// --- JSON-LD (schema.org) -------------------------------------------------

const ORGANIZATION_ID = `${SITE_URL}/#organization`;
const WEBSITE_ID = `${SITE_URL}/#website`;

/** The publisher: who Google credits every article to, with the logo it
 * shows beside them. Referenced from other blocks by `@id`. */
export function organizationJsonLd() {
  return {
    '@type': 'NewsMediaOrganization',
    '@id': ORGANIZATION_ID,
    name: siteName('en'),
    alternateName: siteName('np'),
    url: `${SITE_URL}/`,
    logo: {
      '@type': 'ImageObject',
      url: absoluteUrl(SITE_LOGO.path),
      width: SITE_LOGO.width,
      height: SITE_LOGO.height,
    },
    sameAs: [socialLinks.facebook, socialLinks.instagram, socialLinks.twitter].filter(Boolean),
  };
}

/** Where Google takes the site name it shows in results from. Points at the
 * domain root: Google only reads site names for a domain's home page. */
export function websiteJsonLd(edition: Edition) {
  return {
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    name: siteName('en'),
    alternateName: [siteName('np'), 'nepaliawaz.com'],
    url: `${SITE_URL}/`,
    inLanguage: EDITIONS.map(contentLanguage),
    publisher: { '@id': ORGANIZATION_ID },
    description: siteDescription(edition),
  };
}

/** A reference to the organization block, for `publisher`/`author` fields.
 * Carries name and logo inline too, so a page without the full block (an
 * article) still validates on its own. */
export function publisherRef() {
  const { name, url, logo } = organizationJsonLd();
  return { '@type': 'NewsMediaOrganization', '@id': ORGANIZATION_ID, name, url, logo };
}

/** Breadcrumb trail, first crumb first. The last crumb is the page itself. */
export function breadcrumbJsonLd(crumbs: { name: string; path: string }[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: crumb.name,
      item: absoluteUrl(crumb.path),
    })),
  };
}

/** Breadcrumb label for an edition's homepage. */
export function homeCrumb(edition: Edition) {
  return { name: pickBilingual('Home', 'गृहपृष्ठ', edition), path: editionPath(edition, '/') };
}
