'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';

const SECTIONS = [
  { href: '/dashboard/superadmin', label: 'Overview', exact: true, icon: 'M3 13h4v7H3v-7Zm7-9h4v16h-4V4Zm7 5h4v11h-4V9Z' },
  { href: '/dashboard/superadmin/news', label: 'Articles', icon: 'M4 4h16v16H4V4Zm3 4h10M7 10.5h10M7 13h6' },
  { href: '/dashboard/superadmin/categories', label: 'Categories', icon: 'M4 5h7v7H4V5Zm9 0h7v7h-7V5ZM4 14h7v5H4v-5Zm9 0h7v5h-7v-5Z' },
  { href: '/dashboard/superadmin/review', label: 'Review queue', icon: 'M9 11l3 3 8-8M20 12v7a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h11' },
  { href: '/dashboard/superadmin/users', label: 'Users', icon: 'M9 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-6 8a6 6 0 0 1 12 0M17 8a3 3 0 1 1 0 6M18 14a6 6 0 0 1 4 6' },
  { href: '/dashboard/superadmin/ads', label: 'Ad slots', icon: 'M3 4h18v6H3V4Zm0 10h11v6H3v-6Z' },
  { href: '/dashboard/superadmin/photo-of-the-day', label: 'Photo of the Day', icon: 'M4 7h3l2-3h6l2 3h3v13H4V7Zm8 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z' },
  { href: '/dashboard/superadmin/comments', label: 'Comments', icon: 'M21 12a8 8 0 1 1-3.4-6.5L21 4l-1.2 4.3A7.96 7.96 0 0 1 21 12Z' },
  { href: '/dashboard/superadmin/enquiries', label: 'Enquiries', icon: 'M4 6h16v12H4V6Zm0 0 8 6 8-6' },
  { href: '/dashboard/superadmin/company', label: 'Site & company details', icon: 'M4 20V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v15M15 10h4a1 1 0 0 1 1 1v9M2 20h20M8 8h3M8 12h3M8 16h3' },
  { href: '/dashboard/superadmin/analytics', label: 'Analytics', icon: 'M4 19V5m5 14V9m5 10V3m5 16v-7' },
];

const NEWS_HREF = '/dashboard/superadmin/news';

export interface NavCategoryGroup {
  label: string;
  categories: { id: number; name: string }[];
}

/** Persistent left nav for the superadmin dashboard shell (layout.tsx) —
 * highlights the active section against the current route. Under "Articles"
 * it lists every category (one group per edition); each links to the
 * articles table filtered by `?category=<id>`. */
export function SuperadminNav({ categoryGroups = [] }: { categoryGroups?: NavCategoryGroup[] }) {
  const pathname = usePathname();

  return (
    <nav className="flex gap-1 overflow-x-auto rounded-2xl border border-neutral-200 bg-white p-2 shadow-sm lg:w-56 lg:shrink-0 lg:flex-col lg:gap-0.5 lg:self-start lg:overflow-visible dark:border-neutral-800 dark:bg-neutral-900">
      {SECTIONS.map((section) => {
        const active = section.exact ? pathname === section.href : pathname.startsWith(section.href);
        return (
          <div key={section.href} className="contents lg:block">
            <Link
              href={section.href}
              className={`flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors ${
                active
                  ? 'bg-brand/10 text-brand'
                  : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100'
              }`}
            >
              <svg aria-hidden viewBox="0 0 24 24" fill="none" className="h-4.5 w-4.5 shrink-0">
                <path d={section.icon} stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {section.label}
            </Link>
            {section.href === NEWS_HREF && categoryGroups.length > 0 && (
              // useSearchParams needs a Suspense boundary (Next prerendering).
              <Suspense fallback={<CategoryLinks groups={categoryGroups} activeId={null} />}>
                <ActiveCategoryLinks groups={categoryGroups} />
              </Suspense>
            )}
          </div>
        );
      })}
    </nav>
  );
}

function ActiveCategoryLinks({ groups }: { groups: NavCategoryGroup[] }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeId = pathname === NEWS_HREF ? searchParams.get('category') : null;
  return <CategoryLinks groups={groups} activeId={activeId} />;
}

function CategoryLinks({ groups, activeId }: { groups: NavCategoryGroup[]; activeId: string | null }) {
  return (
    <div className="hidden lg:mt-1 lg:mb-2 lg:ml-5 lg:flex lg:flex-col lg:gap-3 lg:border-l lg:border-neutral-200 lg:pl-3 dark:lg:border-neutral-800">
      {groups.map((group) => (
        <div key={group.label}>
          <p className="px-2 pb-1 text-[11px] font-semibold tracking-wide text-neutral-400 uppercase">{group.label}</p>
          <ul className="flex flex-col gap-0.5">
            {group.categories.map((category) => {
              const active = activeId === String(category.id);
              return (
                <li key={category.id}>
                  <Link
                    href={`${NEWS_HREF}?category=${category.id}`}
                    className={`block truncate rounded-md px-2 py-1.5 text-sm transition-colors ${
                      active
                        ? 'bg-brand/10 font-medium text-brand'
                        : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100'
                    }`}
                  >
                    {category.name}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
