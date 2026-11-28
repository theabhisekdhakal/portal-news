import Link from 'next/link';

const ACCENTS = {
  brand: 'border-brand/20 bg-brand/5 text-brand',
  amber: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-400',
  emerald: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-400',
  red: 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-400',
  neutral: 'border-neutral-200 bg-neutral-50 text-neutral-700 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300',
} as const;

export function StatCard({
  label,
  value,
  hint,
  accent = 'neutral',
  href,
  active = false,
}: {
  label: string;
  value: number | string;
  hint?: string;
  accent?: keyof typeof ACCENTS;
  /** Makes the card a link, e.g. to filter the list below it. */
  href?: string;
  /** Rings the card while the filter it links to is applied. */
  active?: boolean;
}) {
  const className = `rounded-lg border p-4 ${ACCENTS[accent]} ${active ? 'ring-2 ring-current' : ''}`;
  const content = (
    <>
      <p className="text-xs font-semibold tracking-wide uppercase opacity-80">{label}</p>
      <p className="mt-1 text-3xl font-bold text-neutral-950 dark:text-white">{value}</p>
      {hint && <p className="mt-1 text-xs opacity-70">{hint}</p>}
    </>
  );
  return href ? (
    <Link href={href} className={`${className} block transition-shadow hover:shadow-md`}>
      {content}
    </Link>
  ) : (
    <div className={className}>{content}</div>
  );
}
