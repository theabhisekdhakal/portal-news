import Link from 'next/link';
import type { NewsListItem } from '@/features/news/types';
import { formatCount, pickBilingual, plural, type Lang } from '@/lib/format';
import { editionHref, type Edition } from '@/lib/edition';

/** Compact numbered ranking list for the sidebar — "Most Viewed" / "Hot in
 * <category>" — text-only so a reader can scan several stories at once
 * without images pushing the sidebar's total height way past the article. */
export function RankedSidebarList({
  title,
  items,
  lang = 'en',
  edition,
  showCategory = false,
}: {
  title: string;
  items: NewsListItem[];
  lang?: Lang;
  edition: Edition;
  /** Tag each story with its category — for a one-per-category list. */
  showCategory?: boolean;
}) {
  if (items.length === 0) return null;

  return (
    <section className="mt-8">
      <h2 className="border-b-2 border-brand pb-1.5 text-lg font-extrabold tracking-wide text-neutral-900 uppercase sm:text-2xl">
        {title}
      </h2>
      <ol className="divide-y divide-neutral-200">
        {items.map((article, i) => (
          <li key={article.id} className="flex items-start gap-2.5 py-3 sm:gap-3 sm:py-4">
            <span className="w-5 shrink-0 text-lg font-extrabold text-neutral-300 sm:w-6 sm:text-xl">{i + 1}</span>
            <Link href={editionHref(edition, `/news/${article.slug}`)} className="group min-w-0 flex-1 hover:underline">
              <p className="line-clamp-2 text-sm leading-snug sm:text-lg font-bold text-neutral-900 transition-colors group-hover:text-brand">
                {pickBilingual(article.title, article.title_np, lang)}
              </p>
              <p className="mt-1 text-xs text-neutral-500 sm:mt-1.5 sm:text-sm">
                {showCategory && (
                  <>
                    <span className="text-[11px] font-semibold text-brand uppercase sm:text-sm">
                      {pickBilingual(article.category.name, article.category.name_np, lang)}
                    </span>
                    {' · '}
                  </>
                )}
                {formatCount(article.views, lang)} {plural(article.views, 'view', 'views', lang, 'भ्युज')}
              </p>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
