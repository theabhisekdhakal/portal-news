'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { editionHref, langForEdition, type Edition } from '@/lib/edition';
import { pickBilingual } from '@/lib/format';

/** Persistent left nav for the reporter dashboard shell ([edition]/dashboard/layout.tsx)
 * — same pattern as SuperadminNav.tsx. "District dashboard" only shows for a district
 * reporter/superadmin, decided once by the layout and passed down. "Superadmin
 * dashboard" only shows for a superadmin browsing this reporter view (the layout
 * lets them in too) — it's their direct way back to /dashboard/superadmin, which
 * lives outside the edition prefix and so isn't reachable from these links alone. */
export function ReporterNav({
  edition,
  isDistrictReporter,
  isSuperadmin,
}: {
  edition: Edition;
  isDistrictReporter: boolean;
  isSuperadmin?: boolean;
}) {
  const pathname = usePathname();
  const href = (path: string) => editionHref(edition, path);
  const t = (en: string, np: string) => pickBilingual(en, np, langForEdition(edition));

  const sections = [
    ...(isDistrictReporter
      ? [{ href: href('/dashboard/district-reporter'), label: t('District Dashboard', 'जिल्ला ड्यासबोर्ड'), exact: true }]
      : []),
    { href: href('/dashboard/reporter'), label: t('My Articles', 'मेरा समाचार'), exact: true },
    { href: href('/dashboard/reporter/new'), label: t('New Article', 'नयाँ समाचार'), exact: true },
    { href: href('/dashboard/reporter/breaking'), label: t('Breaking News', 'ताजा खबर'), exact: true },
  ];

  return (
    <nav className="flex gap-1 overflow-x-auto border-b border-neutral-200 lg:w-56 lg:shrink-0 lg:flex-col lg:gap-0.5 lg:overflow-visible lg:border-b-0 lg:border-r lg:pr-4 dark:border-neutral-800">
      {sections.map((section) => {
        const active = section.exact ? pathname === section.href : pathname.startsWith(section.href);
        return (
          <Link
            key={section.href}
            href={section.href}
            className={`shrink-0 rounded-md px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors ${
              active
                ? 'bg-brand/10 text-brand'
                : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-900 dark:hover:text-neutral-100'
            }`}
          >
            {section.label}
          </Link>
        );
      })}

      {isSuperadmin && (
        <Link
          href="/dashboard/superadmin"
          className="mt-2 shrink-0 rounded-md border border-brand/30 bg-brand/10 px-3 py-2.5 text-sm font-semibold whitespace-nowrap text-brand transition-colors hover:bg-brand/15 lg:mt-4"
        >
          ← {t('Superadmin dashboard', 'सुपरएडमिन ड्यासबोर्ड')}
        </Link>
      )}
    </nav>
  );
}
