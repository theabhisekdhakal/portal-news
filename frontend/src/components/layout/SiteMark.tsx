import Image from 'next/image';
import { siteName, type Lang } from '@/lib/format';

/** The site's masthead in miniature — the same brand gradient strip and
 * wordmark as Header.tsx — used wherever the site itself is the author.
 * `subtitle` (e.g. a publish date) is stacked under the wordmark, not the logo. */
export function SiteMark({ className = '', subtitle, lang = 'en' }: { className?: string; subtitle?: React.ReactNode; lang?: Lang }) {
  const name = siteName(lang);
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <Image
        src="/icon-np-256.png"
        alt=""
        width={36}
        height={36}
        className="h-9 w-9 shrink-0 rounded-md border border-neutral-200 bg-white object-contain p-0.5 shadow-xs dark:border-neutral-800"
      />
      {subtitle ? (
        <span className="flex min-w-0 flex-col leading-tight">
          <span className="text-lg font-extrabold tracking-tight text-neutral-950 dark:text-white">{name}</span>
          {subtitle}
        </span>
      ) : (
        <span className="text-lg font-extrabold tracking-tight text-neutral-950 dark:text-white">{name}</span>
      )}
    </span>
  );
}
