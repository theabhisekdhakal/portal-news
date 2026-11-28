import Link from 'next/link';
import type { ReactNode } from 'react';
import { editionHref, type SessionScope } from '@/lib/edition';
import { siteName } from '@/lib/format';

export function AuthShell({
  scope,
  title,
  subtitle,
  children,
  footer,
}: {
  scope: SessionScope;
  title?: string;
  subtitle?: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  const homeHref = scope === 'admin' ? '/' : editionHref(scope, '/');
  const name = siteName(scope === 'admin' ? 'en' : scope);

  return (
    <div className="relative isolate flex min-h-[calc(100vh-4rem)] items-center justify-center overflow-hidden px-4 pt-12 pb-40">
      <AuthBackdrop />

      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <Link
            href={homeHref}
            className="inline-flex items-center gap-2 text-xl font-extrabold tracking-tight text-neutral-950 dark:text-white"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-base text-white">
              {name.charAt(0)}
            </span>
            {name}
          </Link>
          {title && <h1 className="mt-6 text-2xl font-bold text-neutral-950 dark:text-white">{title}</h1>}
          {subtitle && <p className="mt-1.5 text-sm text-neutral-500 dark:text-neutral-400">{subtitle}</p>}
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white/90 p-6 shadow-xl shadow-neutral-200/50 backdrop-blur-sm sm:p-8 dark:border-neutral-800 dark:bg-neutral-900/90 dark:shadow-none">
          {children}
        </div>

        <p className="mt-6 text-center text-base text-neutral-500 dark:text-neutral-400">{footer}</p>
      </div>
    </div>
  );
}

/** Corner chips for the portal's sections — large screens only, gently floating. */
const FLOATING_ICONS = [
  { icon: '📰', className: 'top-[14%] left-[12%]', delay: '0s' },
  { icon: '📅', className: 'top-[30%] right-[12%]', delay: '1.2s' },
  { icon: '🔮', className: 'top-[52%] left-[8%]', delay: '2.4s' },
  { icon: '📷', className: 'top-[10%] right-[22%]', delay: '3.6s' },
];

/**
 * Decorative background for the auth pages, drawn inline rather than from a
 * photo: a soft brand glow at the top, a faint dot grid fading out from the
 * centre, floating section icons, and a Himalayan skyline in three brand-tinted
 * layers along the bottom. All `aria-hidden` and click-through.
 */
function AuthBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_50%_0%,theme(colors.brand/10%),transparent)] dark:bg-[radial-gradient(ellipse_60%_50%_at_50%_0%,theme(colors.brand/16%),transparent)]" />
      <div className="absolute inset-0 bg-[radial-gradient(var(--color-neutral-300)_1px,transparent_1px)] bg-size-[22px_22px] opacity-60 [mask-image:radial-gradient(ellipse_70%_60%_at_50%_40%,black,transparent)] dark:bg-[radial-gradient(var(--color-neutral-700)_1px,transparent_1px)]" />

      {FLOATING_ICONS.map(({ icon, className, delay }) => (
        <span
          key={icon}
          style={{ animationDelay: delay }}
          className={`float-soft absolute hidden h-14 w-14 items-center justify-center rounded-2xl border border-brand/20 bg-white/80 text-2xl shadow-lg shadow-brand/10 lg:flex dark:bg-neutral-900/80 ${className}`}
        >
          {icon}
        </span>
      ))}

      <svg viewBox="0 0 1440 320" preserveAspectRatio="xMidYMax slice" className="absolute inset-x-0 bottom-0 h-56 w-full text-brand sm:h-64">
        <path
          fill="currentColor"
          className="opacity-[0.08] dark:opacity-[0.14]"
          d="M0 320V210l90-40 70 25 90-75 70 40 80-70 70 50 70-30 80 60 80-110 70 70 80-30 80 50 80-70 80 60 80-30 80 50 90-40 100 50v150Z"
        />
        <path
          fill="currentColor"
          className="opacity-[0.12] dark:opacity-[0.2]"
          d="M0 320v-80l120-40 80 30 100-60 80 45 90-35 90 55 100-75 80 50 90-25 90 55 100-65 90 50 90-30 100 45 80-35 60 20v95Z"
        />
        <path
          fill="currentColor"
          className="opacity-[0.18] dark:opacity-[0.28]"
          d="M0 320v-45l140-25 120 30 120-35 140 40 140-30 140 35 140-30 140 25 140-30 120 25 100-15v55Z"
        />
      </svg>
    </div>
  );
}
