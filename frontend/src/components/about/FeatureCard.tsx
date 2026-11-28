import type { ReactNode } from 'react';

export function FeatureCard({
  icon,
  title,
  description,
}: {
  icon: ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-7 shadow-neutral-200/60 dark:border-neutral-800 dark:bg-neutral-900 dark:shadow-none">
      <span className="flex h-10 w-10 items-center sm:h-12 sm:w-12 justify-center rounded-xl bg-brand/10 text-brand dark:bg-brand/15">
        {icon}
      </span>
      <h3 className="mt-3 text-base font-bold sm:mt-5 sm:text-lg text-neutral-950 dark:text-white">{title}</h3>
      <p className="mt-1.5 text-[15px] leading-relaxed sm:mt-2 sm:text-base text-neutral-800 dark:text-neutral-200">{description}</p>
    </div>
  );
}
