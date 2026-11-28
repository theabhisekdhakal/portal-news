'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { pickBilingual } from '@/lib/format';
import { langForEdition, type Edition } from '@/lib/edition';
import { getShortcutItems } from './ShortcutButtons';

/**
 * Calendar and Horoscope entry points on every page except page 1 of the home feed (there they sit
 * inside the breaking-news bar, see `BreakingNewsBar`). On every screen size they are a small dock attached
 * to the right edge of the screen — icon only, opening to show the name on hover/focus (a little
 * smaller below `lg`). The link to the section the reader is already in is left
 * out. Rendered by the root layout, so also on article and other detail pages.
 */
export function PageShortcuts({ edition }: { edition: Edition }) {
  const lang = langForEdition(edition);
  const pathname = usePathname();
  const params = useSearchParams();
  // Page 1 of the home feed (not a search) shows the breaking-news bar, which carries these buttons.
  const barShowsThem = pathname === `/${edition}` && !params.get('search') && (params.get('page') ?? '1') === '1';
  if (barShowsThem) return null;

  const items = getShortcutItems(edition).filter((item) => !(pathname === item.href || pathname.startsWith(`${item.href}/`)));
  if (items.length === 0) return null;

  return (
    // Docked to the right edge of the viewport on every screen size — a bit
    // smaller on phones, where there's no hover to reveal the name, so it's icon-only.
    <nav
      aria-label={pickBilingual('Calendar and Horoscope', 'पात्रो र राशिफल', lang)}
      className="fixed top-1/3 right-0 z-30 flex flex-col items-end gap-1.5 lg:gap-2"
    >
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-label={item.title}
          title={item.detail}
          className="dock-pop group flex items-center gap-2 rounded-l-xl border border-r-0 border-brand/40 bg-white py-2 pr-1.5 pl-2 shadow-lg shadow-black/10 hover:border-brand hover:bg-brand hover:text-white focus-visible:bg-brand focus-visible:text-white lg:py-2.5 lg:pr-2 lg:pl-3 dark:bg-neutral-900"
        >
          <span aria-hidden className="text-xl leading-none lg:text-2xl">
            {item.icon}
          </span>
          <span className="max-w-0 overflow-hidden text-sm font-bold whitespace-nowrap opacity-0 transition-all duration-200 group-hover:mr-1 group-hover:max-w-[8rem] group-hover:opacity-100 group-focus-visible:mr-1 group-focus-visible:max-w-[8rem] group-focus-visible:opacity-100">
            {item.title}
          </span>
        </Link>
      ))}
    </nav>
  );
}
