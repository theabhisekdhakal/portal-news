import Image from 'next/image';
import Link from 'next/link';

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();
}

/** Round photo, or the person's initials when there's no photo. */
export function TeamAvatar({ name, photo, size }: { name: string; photo?: string; size: number }) {
  return (
    <div
      className="relative shrink-0 overflow-hidden rounded-full bg-linear-to-br from-brand to-brand-dark ring-4 ring-brand/10"
      style={{ width: size, height: size }}
    >
      {photo ? (
        <Image src={photo} alt={name} fill sizes={`${size}px`} className="object-cover" />
      ) : (
        <span aria-hidden className="flex h-full w-full items-center justify-center font-extrabold text-white" style={{ fontSize: size / 3 }}>
          {initials(name)}
        </span>
      )}
    </div>
  );
}

/** One person in the org chart: photo, name and role, then the one-line
 * summary with "View details" beside it, linking to the full profile. */
export function TeamMemberCard({
  name,
  role,
  summary,
  photo,
  href,
  viewLabel,
  featured = false,
}: {
  name: string;
  role: string;
  summary: string;
  photo?: string;
  href: string;
  viewLabel: string;
  /** Top of the chart: bigger photo and name. */
  featured?: boolean;
}) {
  return (
    <article className="flex h-full flex-col items-center rounded-2xl border border-neutral-200 bg-white p-5 text-center shadow-sm shadow-neutral-200/60 transition hover:-translate-y-0.5 hover:shadow-md dark:border-neutral-800 dark:bg-neutral-900 dark:shadow-none">
      <TeamAvatar name={name} photo={photo} size={featured ? 128 : 96} />
      <h3 className={`mt-4 font-bold text-neutral-950 dark:text-white ${featured ? 'text-xl' : 'text-base'}`}>{name}</h3>
      <p className="mt-1 text-xs font-semibold tracking-wide text-brand uppercase">{role}</p>
      <div className="mt-4 flex w-full flex-1 items-end justify-between gap-3 border-t border-neutral-100 pt-3 text-left dark:border-neutral-800">
        <p className="line-clamp-2 text-sm leading-snug font-medium text-black dark:text-white">{summary}</p>
        <Link
          href={href}
          className="shrink-0 text-sm font-semibold whitespace-nowrap text-brand transition hover:text-brand-dark"
          aria-label={`${viewLabel}: ${name}`}
        >
          {viewLabel}
        </Link>
      </div>
    </article>
  );
}
