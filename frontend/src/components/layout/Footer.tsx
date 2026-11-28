import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { pickBilingual, siteName } from '@/lib/format';
import { editionHref, type Edition } from '@/lib/edition';
import { getSession } from '@/lib/session';
import { safely } from '@/lib/safe';
import { brandingTagline, getBranding } from '@/features/feedback/branding';
import { getCategories } from '@/features/news/api';
import { orderBySections } from './sections';

type FooterLink = { label: string; href: string };

const LINKS_PER_LIST = 5;
const LIST_GAP = 'gap-x-6 md:gap-x-12 lg:gap-x-6 xl:gap-x-14 2xl:gap-x-20';

function LinkColumn({
  title,
  links,
  className,
}: {
  title: string;
  links: FooterLink[];
  className?: string;
}) {
  // Fills downward: five links, then the next five in a column beside them, and so on.
  const lists = Array.from({ length: Math.ceil(links.length / LINKS_PER_LIST) }, (_, index) =>
    links.slice(index * LINKS_PER_LIST, (index + 1) * LINKS_PER_LIST),
  );
  const middle = Math.floor((lists.length - 1) / 2);

  return (
    // Desktop: a 3-cell grid whose centre cell holds the middle list, with the title
    // placed in that same centre cell — so it starts exactly above the middle list's
    // first word (and a single-list column like Services sits right under its title).
    <div className={`min-w-0 lg:grid lg:grid-cols-[1fr_auto_1fr] ${className ?? ''}`}>
      <h3 className="mb-3 text-sm font-bold tracking-widest whitespace-nowrap text-white uppercase lg:col-start-2 lg:row-start-1 lg:mb-4 lg:text-lg">
        {title}
      </h3>
      {/* Links — single column on mobile/tablet, multi-column on desktop */}
      <ul className="space-y-2 text-xs sm:text-sm lg:hidden">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="transition hover:text-white">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
      {/* Desktop multi-column layout */}
      <LinkLists
        lists={lists.slice(0, middle)}
        className={`lg:col-start-1 lg:row-start-2 justify-self-end ${LIST_GAP} pr-6 md:pr-12 lg:pr-6 xl:pr-14 2xl:pr-20`}
      />
      <LinkLists lists={lists.slice(middle, middle + 1)} className="lg:col-start-2 lg:row-start-2" />
      <LinkLists
        lists={lists.slice(middle + 1)}
        className={`lg:col-start-3 lg:row-start-2 ${LIST_GAP} pl-6 md:pl-12 lg:pl-6 xl:pl-14 2xl:pl-20`}
      />
    </div>
  );
}

function LinkLists({ lists, className }: { lists: FooterLink[][]; className?: string }) {
  return (
    <div className={`hidden lg:flex ${className ?? ''}`}>
      {lists.map((list) => (
        <ul key={list[0].href} className="space-y-2.5 text-[15px]">
          {list.map((link) => (
            <li key={link.href}>
              <Link href={link.href} className="transition hover:text-white">
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}

/** A round social icon link; renders nothing when the superadmin left its link blank. */
function SocialLink({ href, label, small, children }: { href: string; label: string; small?: boolean; children: ReactNode }) {
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      className={`flex items-center justify-center rounded-full bg-neutral-800 text-neutral-300 transition hover:bg-brand hover:text-white ${small ? 'h-8 w-8' : 'h-10 w-10'}`}
    >
      {children}
    </a>
  );
}

export async function Footer({ edition }: { edition: Edition }) {
  const session = await getSession(edition);
  const branding = await getBranding();
  const tagline = brandingTagline(branding, session.lang);
  const footerLogo = branding.logoDark ?? '/logo-national-press-dark.png';
  const href = (path: string) => editionHref(edition, path);
  const t = (en: string, np: string) => pickBilingual(en, np, session.lang);


  // The superadmin's menu sections first, in menu order (same as the header), then the rest.
  const categories = orderBySections(await safely(getCategories(edition), []));
  const categoryLinks: FooterLink[] = categories.map((category) => ({
    label: pickBilingual(category.name, category.name_np, session.lang),
    href: href(`/category/${category.slug}`),
  }));

  const columns: { title: string; links: FooterLink[] }[] = [
    {
      title: t('News', 'समाचार'),
      links: [
        { label: t('Top stories', 'मुख्य समाचार'), href: href('/') },
        { label: t('Trending', 'ट्रेन्डिङ'), href: href('/trending') },
        ...categoryLinks,
      ],
    },
    {
      title: t('Services', 'सेवाहरू'),
      links: [
        { label: t('Media', 'मिडिया'), href: href('/media') },
        { label: t('Photo of the Day', 'आजको तस्बिर'), href: href('/photo-of-the-day') },
        { label: t('Calendar', 'पात्रो'), href: href('/calendar') },
        { label: t('Rashifal', 'राशिफल'), href: href('/rashifal') },
      ],
    },
  ];

  // Mobile: News shows only categories (no Top stories / Trending)
  const mobileColumns: { title: string; links: FooterLink[] }[] = [
    {
      title: t('News', 'समाचार'),
      links: categoryLinks,
    },
    columns[1], // Services stays the same
  ];

  return (
    <footer className="mt-auto bg-neutral-950 text-neutral-400">
      <div className="h-1.5 bg-linear-to-r from-brand to-accent" />

      {/* ── MOBILE FOOTER (hidden on lg+) ──────────────────────────────── */}
      <div className="lg:hidden">
        {/* Brand block, left-aligned like the desktop one: logo, tagline,
            Follow us + social icons right below it, then the email. */}
        <div className="flex flex-col items-start gap-3 px-4 pt-8 pb-5">
          <a href={href('/')} aria-label={siteName(session.lang)} className="transition-opacity hover:opacity-80">
            <Image
              src={footerLogo}
              alt={siteName(session.lang)}
              width={593}
              height={140}
              className="h-8 w-auto object-contain"
            />
          </a>
          {tagline && <p className="max-w-sm text-xs leading-relaxed text-neutral-500">{tagline}</p>}
          <div className="flex items-center gap-3">
            <p className="text-[10px] font-bold tracking-widest text-neutral-500 uppercase">
              {t('Follow us', 'फलो गर्नुहोस्')}:
            </p>
            <div className="flex items-center gap-1.5">
              <SocialLink href={branding.social.facebook} label="Facebook" small>
                <svg aria-hidden viewBox="0 0 24 24" fill="currentColor" className="h-3.5 w-3.5">
                  <path d="M13.5 21v-7.9h2.65l.4-3.08H13.5V8.06c0-.89.25-1.5 1.52-1.5h1.63V3.8c-.28-.04-1.25-.12-2.37-.12-2.35 0-3.96 1.43-3.96 4.06v2.27H7.65v3.08h2.67V21h3.18Z" />
                </svg>
              </SocialLink>
              <SocialLink href={branding.social.instagram} label="Instagram" small>
                <svg aria-hidden viewBox="0 0 24 24" fill="none" className="h-3.5 w-3.5">
                  <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" stroke="currentColor" strokeWidth="1.6" />
                  <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.6" />
                  <circle cx="17.2" cy="6.8" r="1" fill="currentColor" />
                </svg>
              </SocialLink>
              <SocialLink href={branding.social.twitter} label="X (Twitter)" small>
                <svg aria-hidden viewBox="0 0 24 24" fill="currentColor" className="h-3 w-3">
                  <path d="M13.85 10.62 21.02 3h-2.1l-6.15 6.6L7.9 3H2l7.53 10.68L2.3 21h2.1l6.5-6.98L15.85 21H21.8l-7.95-10.38Zm-2.3 2.47-.76-1.03L5.3 4.53h2.4l4.83 6.55.76 1.03 6.28 8.5h-2.4l-5.62-7.52Z" />
                </svg>
              </SocialLink>
            </div>
          </div>
          <a
            href={`mailto:${branding.email}`}
            className="flex items-center gap-1.5 text-xs break-all text-neutral-400 transition hover:text-white"
          >
            <svg aria-hidden viewBox="0 0 24 24" fill="none" className="h-3.5 w-3.5 shrink-0 text-accent">
              <rect x="3" y="5" width="18" height="14" rx="2" stroke="currentColor" strokeWidth="1.6" />
              <path d="m3.5 6.5 8.5 6 8.5-6" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
            </svg>
            <span className="sr-only">{t('Email', 'इमेल')}: </span>
            {branding.email}
          </a>
        </div>

        {/* Quick-links: News gets two-thirds of the width with its links in two
            columns; Services sits in the last third, after a divider. */}
        <div className="grid grid-cols-[2fr_1fr] border-t border-neutral-800 px-4 py-5">
          {mobileColumns.map((col, index) => (
            <div key={col.title} className={index > 0 ? 'min-w-0 border-l border-neutral-800 pl-3' : 'min-w-0 pr-3'}>
              {/* pl-2.5 = the bullet's width (w-1) + its gap (gap-1.5), so the
                  title starts exactly above the first word of the links. */}
              <p className="mb-2.5 pl-2.5 text-[10px] font-bold tracking-widest text-neutral-500 uppercase">
                {col.title}
              </p>
              <ul className={index === 0 ? 'grid grid-cols-2 gap-x-3 gap-y-2' : 'space-y-2'}>
                {col.links.map((link) => (
                  <li key={link.href} className="min-w-0">
                    <Link
                      href={link.href}
                      className="flex items-center gap-1.5 text-xs font-medium text-neutral-300 transition hover:text-white"
                    >
                      <span className="h-1 w-1 shrink-0 rounded-full bg-brand opacity-70" />
                      <span className="min-w-0 break-words">{link.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Legal links */}
        <nav
          aria-label={t('Legal', 'कानूनी')}
          className="flex flex-wrap justify-center gap-x-4 gap-y-2 border-t border-neutral-800 px-4 py-4 text-[11px] text-neutral-500"
        >
          {[
            { label: t('About', 'बारेमा'), path: '/about' },
            { label: t('Privacy', 'गोपनीयता'), path: '/privacy' },
            { label: t('Terms', 'सर्तहरू'), path: '/terms' },
            { label: t('Contact', 'सम्पर्क'), path: '/contact' },
            { label: t('Team', 'टिम'), path: '/team' },
          ].map((item) => (
            <Link key={item.path} href={href(item.path)} className="whitespace-nowrap transition hover:text-white">
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Copyright */}
        <p className="border-t border-neutral-800 py-4 text-center text-[11px] text-neutral-600">
          © {new Date().getFullYear()} {siteName(session.lang)}. {t('All rights reserved.', 'सर्वाधिकार सुरक्षित।')}
        </p>
      </div>

      {/* ── DESKTOP FOOTER (hidden below lg) ───────────────────────────── */}
      <div className="mx-auto hidden max-w-[1800px] px-10 xl:px-14 lg:block">
        <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(max-content,1.7fr)_minmax(max-content,0.8fr)] gap-x-16 gap-y-10 py-12">

          {/* Brand block */}
          <div className="max-w-sm">
            <a href={href('/')} className="inline-block shrink-0 transition-opacity hover:opacity-90" aria-label={siteName(session.lang)}>
              <Image
                src={footerLogo}
                alt={siteName(session.lang)}
                width={593}
                height={140}
                className="h-10 w-auto object-contain"
              />
            </a>
            {tagline && <p className="mt-3 text-[15px] leading-relaxed text-neutral-400">{tagline}</p>}
            <a href={`mailto:${branding.email}`} className="mt-4 inline-flex items-center gap-2 text-[15px] break-all transition hover:text-white">
              <svg aria-hidden viewBox="0 0 24 24" fill="none" className="h-5 w-5 shrink-0 text-accent">
                <rect x="3" y="5" width="18" height="14" rx="2" stroke="currentColor" strokeWidth="1.6" />
                <path d="m3.5 6.5 8.5 6 8.5-6" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
              </svg>
              <span className="sr-only">{t('Email', 'इमेल')}: </span>
              {branding.email}
            </a>
            <div className="mt-6 flex items-center gap-3">
              <SocialLink href={branding.social.facebook} label="Facebook">
                <svg aria-hidden viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
                  <path d="M13.5 21v-7.9h2.65l.4-3.08H13.5V8.06c0-.89.25-1.5 1.52-1.5h1.63V3.8c-.28-.04-1.25-.12-2.37-.12-2.35 0-3.96 1.43-3.96 4.06v2.27H7.65v3.08h2.67V21h3.18Z" />
                </svg>
              </SocialLink>
              <SocialLink href={branding.social.instagram} label="Instagram">
                <svg aria-hidden viewBox="0 0 24 24" fill="none" className="h-5 w-5">
                  <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" stroke="currentColor" strokeWidth="1.6" />
                  <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.6" />
                  <circle cx="17.2" cy="6.8" r="1" fill="currentColor" />
                </svg>
              </SocialLink>
              <SocialLink href={branding.social.twitter} label="X (Twitter)">
                <svg aria-hidden viewBox="0 0 24 24" fill="currentColor" className="h-4.5 w-4.5">
                  <path d="M13.85 10.62 21.02 3h-2.1l-6.15 6.6L7.9 3H2l7.53 10.68L2.3 21h2.1l6.5-6.98L15.85 21H21.8l-7.95-10.38Zm-2.3 2.47-.76-1.03L5.3 4.53h2.4l4.83 6.55.76 1.03 6.28 8.5h-2.4l-5.62-7.52Z" />
                </svg>
              </SocialLink>
            </div>
          </div>

          {/* Link columns */}
          <div className="col-span-2 grid grid-cols-2 gap-x-16">
            {columns.map((column, index) => (
              <LinkColumn
                key={column.title}
                title={column.title}
                links={column.links}
                className={index > 0 ? 'border-l border-neutral-800 pl-16' : undefined}
              />
            ))}
          </div>
        </div>

        {/* Legal nav */}
        <nav
          aria-label={t('Legal', 'कानूनी')}
          className="flex flex-wrap items-center justify-center gap-x-32 gap-y-2 border-t border-neutral-800 py-5 text-[15px]"
        >
          <Link href={href('/about')} className="whitespace-nowrap transition hover:text-white">{t('About us', 'हाम्रो बारेमा')}</Link>
          <Link href={href('/privacy')} className="whitespace-nowrap transition hover:text-white">{t('Privacy Policy', 'गोपनीयता नीति')}</Link>
          <Link href={href('/terms')} className="whitespace-nowrap transition hover:text-white">{t('Terms of Use', 'प्रयोगका सर्तहरू')}</Link>
          <Link href={href('/contact')} className="whitespace-nowrap transition hover:text-white">{t('Contact us', 'सम्पर्क')}</Link>
          <Link href={href('/team')} className="whitespace-nowrap transition hover:text-white">{t('Our team', 'हाम्रो टिम')}</Link>
        </nav>

        {/* Copyright */}
        <p className="border-t border-neutral-800 py-6 text-center text-sm text-neutral-500">
          © {new Date().getFullYear()} {siteName(session.lang)}. {t('All rights reserved.', 'सर्वाधिकार सुरक्षित।')}
        </p>
      </div>
    </footer>
  );
}
