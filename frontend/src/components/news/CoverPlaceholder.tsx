import { siteName } from '@/lib/format';

/** Soft background + ink per tint, light and dark (the `dark:` variant follows
 * `data-theme`, see globals.css). Written out in full so Tailwind sees them. */
const TINTS = {
  rose: 'bg-rose-50 text-rose-400 dark:bg-rose-950/40 dark:text-rose-300/70',
  indigo: 'bg-indigo-50 text-indigo-400 dark:bg-indigo-950/40 dark:text-indigo-300/70',
  sky: 'bg-sky-50 text-sky-500 dark:bg-sky-950/40 dark:text-sky-300/70',
  amber: 'bg-amber-50 text-amber-500 dark:bg-amber-950/40 dark:text-amber-300/70',
  emerald: 'bg-emerald-50 text-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-300/70',
  orange: 'bg-orange-50 text-orange-400 dark:bg-orange-950/40 dark:text-orange-300/70',
  violet: 'bg-violet-50 text-violet-400 dark:bg-violet-950/40 dark:text-violet-300/70',
  teal: 'bg-teal-50 text-teal-500 dark:bg-teal-950/40 dark:text-teal-300/70',
  cyan: 'bg-cyan-50 text-cyan-500 dark:bg-cyan-950/40 dark:text-cyan-300/70',
  fuchsia: 'bg-fuchsia-50 text-fuchsia-400 dark:bg-fuchsia-950/40 dark:text-fuchsia-300/70',
  stone: 'bg-stone-100 text-stone-400 dark:bg-stone-900 dark:text-stone-400',
  neutral: 'bg-neutral-100 text-neutral-400 dark:bg-neutral-900 dark:text-neutral-500',
} as const;

/** Category slug -> tint, so a section's imageless stories all look alike.
 * Both editions' slugs are listed (the Nepali edition's politics and sports
 * predate the shared English ones); anything else gets the neutral tint. */
const CATEGORY_TINT: Record<string, keyof typeof TINTS> = {
  politics: 'rose',
  rajniti: 'rose',
  national: 'indigo',
  world: 'sky',
  business: 'amber',
  health: 'emerald',
  sports: 'orange',
  khelkud: 'orange',
  technology: 'violet',
  education: 'teal',
  society: 'cyan',
  entertainment: 'fuchsia',
  editorial: 'stone',
  opinion: 'stone',
  blog: 'stone',
};

/** Stand-in for a missing cover image: a newspaper icon (plus the site name
 * where the card is wide enough) on the category's tint. It fills its parent,
 * so it takes the exact box — aspect ratio, rounding, overflow — that the card
 * gives a real cover, and the layout never shifts. Purely decorative: hidden
 * from assistive tech, which already gets the headline next to it. */
export function CoverPlaceholder({ categorySlug, className = '' }: { categorySlug?: string; className?: string }) {
  const tint = TINTS[(categorySlug && CATEGORY_TINT[categorySlug]) || 'neutral'];

  return (
    <div aria-hidden className={`@container flex h-full w-full flex-col items-center justify-center gap-1.5 ${tint} ${className}`}>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-[clamp(1.5rem,18cqw,4rem)]"
      >
        <path d="M12 7.5h1.5m-1.5 3h1.5m-7.5 3h7.5m-7.5 3h7.5m3-9h3.375c.621 0 1.125.504 1.125 1.125V18a2.25 2.25 0 0 1-2.25 2.25M16.5 7.5V18a2.25 2.25 0 0 0 2.25 2.25M16.5 7.5V4.875c0-.621-.504-1.125-1.125-1.125H4.125C3.504 3.75 3 4.254 3 4.875V18a2.25 2.25 0 0 0 2.25 2.25h13.5M6 7.5h3v3H6v-3Z" />
      </svg>
      <span className="hidden max-w-[90%] truncate text-xs font-bold tracking-tight opacity-80 @[12rem]:block @[28rem]:text-base">
        {siteName()}
      </span>
    </div>
  );
}
