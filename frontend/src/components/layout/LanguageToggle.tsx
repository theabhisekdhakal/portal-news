import Link from 'next/link';
import { otherEdition, type Edition } from '@/lib/edition';

/** Links to the OTHER edition's homepage — English and Nepali are now
 * separate editions, not a per-reader display preference (see CLAUDE.md
 * pasted-content Phase 2: "The English/नेपाली toggle must go to the OTHER
 * edition's homepage"). */
export function LanguageToggle({ edition }: { edition: Edition }) {
  const target = otherEdition(edition);
  const label = target === 'np' ? 'नेपाली' : 'English';
  const language = target === 'np' ? 'ne' : 'en';

  return (
    <Link
      href={`/${target}`}
      hrefLang={language}
      lang={language}
      className="whitespace-nowrap rounded-full border border-neutral-300 px-2 py-1 text-[11px] font-semibold text-neutral-500 hover:border-neutral-950 hover:text-neutral-950 sm:px-2.5 sm:py-1.5 sm:text-xs 2xl:text-base dark:border-neutral-700 dark:text-neutral-400 dark:hover:border-white dark:hover:text-white"
    >
      {label}
    </Link>
  );
}
