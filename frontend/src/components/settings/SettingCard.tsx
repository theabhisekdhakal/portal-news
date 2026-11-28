import type { ReactNode } from 'react';

export function SettingCard({
  icon,
  title,
  description,
  children,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm shadow-neutral-200/60 dark:border-neutral-800 dark:bg-neutral-900 dark:shadow-none">
      <div className="flex items-start gap-3.5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand dark:bg-brand/15">
          {icon}
        </span>
        <div>
          <h2 className="text-lg font-bold text-neutral-950 dark:text-white">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-neutral-500 dark:text-neutral-400">{description}</p>}
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}
