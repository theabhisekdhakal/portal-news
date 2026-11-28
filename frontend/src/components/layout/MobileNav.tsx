'use client';

import { useState } from 'react';
import { pickBilingual, type Lang } from '@/lib/format';
import { editionHref, type Edition } from '@/lib/edition';
import { NavLink } from './NavLink';

const navLink =
  'flex items-center gap-2.5 py-2.5 text-sm font-semibold hover:text-brand transition-colors';
const navLinkIdle = 'text-neutral-800 dark:text-neutral-200';

type NavCategory = { id: number; name: string; name_np: string; slug: string };

/** Phone/tablet fallback for the desktop nav row + search bar, both of which are `lg:`-only
 * (see Header.tsx) — a hamburger trigger that opens a full category list plus search, since
 * below `lg` there is otherwise no way to reach most categories or search at all. */
export function MobileNav({ categories, edition, lang }: { categories: NavCategory[]; edition: Edition; lang: Lang }) {
  const [open, setOpen] = useState(false);
  const href = (path: string) => editionHref(edition, path);
  const close = () => setOpen(false);

  return (
    <>
      {/* Hamburger trigger */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={pickBilingual('Open menu', 'मेनु खोल्नुहोस्', lang)}
        aria-expanded={open}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-neutral-700 hover:bg-neutral-100 lg:hidden dark:text-neutral-300 dark:hover:bg-neutral-800 transition-colors"
      >
        <svg aria-hidden viewBox="0 0 24 24" fill="none" className="h-5 w-5">
          <path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          {/* Backdrop */}
          <button
            type="button"
            aria-label={pickBilingual('Close menu', 'मेनु बन्द गर्नुहोस्', lang)}
            onClick={close}
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
          />

          {/* Drawer */}
          <div className="absolute inset-y-0 left-0 flex w-[80vw] max-w-xs flex-col bg-white shadow-2xl dark:bg-neutral-950">
            {/* Drawer header */}
            <div className="flex items-center justify-between border-b border-neutral-100 px-4 py-3 dark:border-neutral-800">
              <span className="text-sm font-bold uppercase tracking-widest text-neutral-500 dark:text-neutral-400">
                {pickBilingual('Menu', 'मेनु', lang)}
              </span>
              <button
                type="button"
                onClick={close}
                aria-label={pickBilingual('Close menu', 'मेनु बन्द गर्नुहोस्', lang)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-white transition-colors"
              >
                <svg aria-hidden viewBox="0 0 24 24" fill="none" className="h-4 w-4">
                  <path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            {/* Search */}
            <div className="px-4 py-3 border-b border-neutral-100 dark:border-neutral-800">
              <form action={href('/')} method="GET" role="search">
                <label htmlFor="mobile-site-search" className="sr-only">
                  {pickBilingual('Search news', 'समाचार खोज्नुहोस्', lang)}
                </label>
                <div className="flex items-center gap-2 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 focus-within:border-brand focus-within:bg-white dark:border-neutral-700 dark:bg-neutral-900 dark:focus-within:bg-neutral-900 transition-colors">
                  <svg aria-hidden viewBox="0 0 20 20" fill="none" className="h-3.5 w-3.5 shrink-0 text-neutral-400">
                    <circle cx="9" cy="9" r="6.5" stroke="currentColor" strokeWidth="1.5" />
                    <path d="m18 18-4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  </svg>
                  <input
                    id="mobile-site-search"
                    type="search"
                    name="search"
                    placeholder={pickBilingual('Search news…', 'समाचार खोज्नुहोस्…', lang)}
                    className="w-full bg-transparent text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none dark:text-neutral-100"
                  />
                </div>
              </form>
            </div>

            {/* Nav links */}
            <nav className="flex-1 overflow-y-auto px-4 py-2">
              <ul className="flex flex-col">
                <li>
                  <NavLink
                    href={href('/')}
                    exact
                    onClick={close}
                    className={navLink}
                    activeClassName="text-brand"
                    inactiveClassName={navLinkIdle}
                  >
                    <svg aria-hidden viewBox="0 0 20 20" fill="none" className="h-4 w-4 shrink-0 opacity-50">
                      <path d="M3 9.5L10 3l7 6.5V17a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/>
                    </svg>
                    {pickBilingual('Home', 'गृहपृष्ठ', lang)}
                  </NavLink>
                </li>
                {categories.map((category) => (
                  <li key={category.id} className="border-t border-neutral-100 dark:border-neutral-800/60">
                    <NavLink
                      href={href(`/category/${category.slug}`)}
                      onClick={close}
                      className={navLink}
                      activeClassName="text-brand"
                      inactiveClassName={navLinkIdle}
                    >
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-40" />
                      {pickBilingual(category.name, category.name_np, lang)}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </div>
      )}
    </>
  );
}
