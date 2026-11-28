import 'server-only';
import { cache } from 'react';
import { CONTACT_EMAIL, SITE_NAME, SITE_NAME_NP, SOCIAL_LINKS } from '@/lib/config';
import { pickBilingual, setSiteNames, type Lang } from '@/lib/format';
import { safely } from '@/lib/safe';
import { setSocialLinks } from '@/lib/seo';
import { getSiteBranding } from './api';

/** The superadmin-editable site identity (Company details), resolved with the
 * bundled defaults for anything Django can't supply. */
export interface Branding {
  name: string;
  nameNp: string;
  /** Logo on light backgrounds; null = the bundled `/logo-national-press.png`. */
  logo: string | null;
  /** Logo on dark backgrounds; null = the bundled dark logo. */
  logoDark: string | null;
  tagline: string;
  taglineNp: string;
  email: string;
  social: { facebook: string; instagram: string; twitter: string };
}

const DEFAULT_BRANDING: Branding = {
  name: SITE_NAME,
  nameNp: SITE_NAME_NP,
  logo: null,
  logoDark: null,
  tagline: 'News from your own ward first, then the wider world — plus media, a Bikram Sambat calendar and daily rashifal.',
  taglineNp: 'पहिले आफ्नै वडाको समाचार, त्यसपछि देश र विश्व — साथै मिडिया, विक्रम सम्वत् पात्रो र दैनिक राशिफल।',
  email: CONTACT_EMAIL,
  social: SOCIAL_LINKS,
};

/** Once per request (React `cache`). Also points `siteName()` at the saved
 * name, so every sync caller (SEO helpers, bylines) uses it — call this before
 * them in a layout, generateMetadata or route handler. Falls back to the
 * bundled branding if Django is unreachable. */
export const getBranding = cache(async (): Promise<Branding> => {
  const details = await safely(getSiteBranding(), null);
  if (!details) return DEFAULT_BRANDING;

  const social = { facebook: details.facebook_url, instagram: details.instagram_url, twitter: details.twitter_url };
  setSiteNames(details.name, details.name_np);
  setSocialLinks(social);
  return {
    name: details.name || SITE_NAME,
    nameNp: details.name_np,
    logo: details.logo,
    logoDark: details.logo_dark ?? details.logo,
    tagline: details.tagline,
    taglineNp: details.tagline_np,
    email: details.email,
    social,
  };
});

/** The tagline in the reader's language. */
export function brandingTagline(branding: Branding, lang: Lang): string {
  return pickBilingual(branding.tagline, branding.taglineNp, lang);
}
