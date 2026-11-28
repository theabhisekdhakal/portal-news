import type { ReactNode } from 'react';

/**
 * Title block shared by the Calendar and Horoscope pages so they read as one section: an icon
 * tile, the title, an optional one-line description, and an optional slot on the right (tabs,
 * day navigation…). Ends in a thin rule so the content below has a clear start.
 */
export function PageHeader({
  icon,
  title,
  description,
  actions,
}: {
  icon: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-neutral-200 pb-4 dark:border-neutral-800">
      <div className="flex min-w-0 items-center gap-4">
        <span
          aria-hidden
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-2xl ring-1 ring-brand/20"
        >
          {icon}
        </span>
        <div className="min-w-0">
          <h1 className="text-2xl leading-tight font-bold text-neutral-950 sm:text-3xl dark:text-white">{title}</h1>
          {description && <p className="mt-0.5 max-w-2xl text-sm text-neutral-500 sm:text-base dark:text-neutral-400">{description}</p>}
        </div>
      </div>
      {actions}
    </header>
  );
}
