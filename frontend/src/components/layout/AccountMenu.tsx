'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { pickBilingual, type Lang } from '@/lib/format';

/**
 * Single profile-menu pattern most news portals converge on (Ekantipur,
 * OnlineKhabar, BBC): one avatar dropdown for every logged-in role, whose
 * contents change by role, rather than a top-level button whose label/href
 * silently changes meaning per role (the earlier "Dashboard" button that
 * sometimes meant "My account" was confusing readers — see git history).
 * A `<details>`/`<summary>` disclosure does the open/close; the small client
 * effect only closes it again — on a menu click, an outside click, Escape or a
 * route change — because the Header persists across client navigations and a
 * bare `<details>` would otherwise stay open on the next page.
 */
export function AccountMenu({
  lang,
  displayName,
  avatar,
  accountHref,
  notesHref,
  settingsHref,
  dashboardHref,
  dashboardLabel,
  logoutAction,
}: {
  lang: Lang;
  displayName: string;
  avatar: string | null;
  /** Omitted for a pure superadmin session — it authenticates separately
   * from any edition, so it has no `/me` (edition-scoped) page to land on;
   * its own profile already shows in the superadmin dashboard's header. */
  accountHref?: string;
  /** The reader's private notes — edition-scoped like `accountHref`, so
   * omitted for a pure superadmin session too. */
  notesHref?: string;
  settingsHref: string;
  dashboardHref?: string;
  dashboardLabel?: string;
  logoutAction: () => Promise<void>;
}) {
  const t = (en: string, np: string) => pickBilingual(en, np, lang);
  const initial = displayName.charAt(0).toUpperCase();
  const ref = useRef<HTMLDetailsElement>(null);
  const pathname = usePathname();
  const close = () => ref.current?.removeAttribute('open');

  useEffect(close, [pathname]);

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) close();
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') close();
    }
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return (
    <details ref={ref} className="group relative">
      <summary
        className="flex list-none items-center gap-2 rounded-full border border-neutral-300 py-1 pr-3 pl-1 text-sm font-semibold marker:content-none hover:border-neutral-950 dark:border-neutral-700 dark:hover:border-white [&::-webkit-details-marker]:hidden"
      >
        {avatar ? (
          <Image src={avatar} alt="" width={28} height={28} className="h-7 w-7 rounded-full object-cover" />
        ) : (
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">
            {initial}
          </span>
        )}
        <span className="hidden max-w-24 truncate sm:inline">{displayName}</span>
        <svg aria-hidden viewBox="0 0 20 20" fill="none" className="h-3.5 w-3.5 shrink-0 text-neutral-500 transition-transform group-open:rotate-180">
          <path d="m5 7.5 5 5 5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>

      <div onClick={close} className="absolute right-0 z-50 mt-2 w-52 overflow-hidden rounded-xl border border-neutral-200 bg-white py-1.5 text-sm font-medium shadow-lg dark:border-neutral-800 dark:bg-neutral-900">
        {dashboardHref && (
          <Link href={dashboardHref} className="block px-4 py-2.5 text-brand hover:bg-neutral-100 dark:hover:bg-neutral-800">
            {dashboardLabel}
          </Link>
        )}
        {accountHref && (
          <Link href={accountHref} className="block px-4 py-2.5 text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-neutral-800">
            {t('My account', 'मेरो खाता')}
          </Link>
        )}
        {notesHref && (
          <Link href={notesHref} className="block px-4 py-2.5 text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-neutral-800">
            {t('My notes', 'मेरा नोटहरू')}
          </Link>
        )}
        <Link href={settingsHref} className="block px-4 py-2.5 text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-neutral-800">
          {t('Settings', 'सेटिङहरू')}
        </Link>
        <form action={logoutAction} className="border-t border-neutral-200 dark:border-neutral-800">
          <button type="submit" className="block w-full px-4 py-2.5 text-left text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40">
            {t('Log out', 'लग आउट')}
          </button>
        </form>
      </div>
    </details>
  );
}
