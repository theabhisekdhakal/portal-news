import Image from 'next/image';
import Link from 'next/link';
import type { NewsListItem } from '@/features/news/types';
import { authorDisplayName, formatRelativeTime, pickBilingual, type Lang } from '@/lib/format';
import { editionHref, type Edition } from '@/lib/edition';
import { Subheading } from './Subheading';

/** Shared card layout for the right-sidebar sections (Opinion, Blog, Editorial) —
 * author photo centered, then the bold headline, then the author's name
 * underlined in the brand red, all centered — so every
 * sidebar section reads the same way. Clicking through to the article
 * itself shows that story's own cover image (see app/news/[slug]/page.tsx). */
export function SidebarArticleList({ articles, lang = 'en', edition }: { articles: NewsListItem[]; lang?: Lang; edition: Edition }) {
  return (
    <ul className="divide-y divide-neutral-200">
      {articles.map((article) => (
        <li key={article.id} className="py-4 sm:py-6">
          <Link href={editionHref(edition, `/news/${article.slug}`)} className="group flex flex-col items-center text-center">
            <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full bg-neutral-200 sm:h-24 sm:w-24">
              {article.author.avatar ? (
                <Image
                  src={article.author.avatar}
                  alt={authorDisplayName(article.author, lang)}
                  fill
                  sizes="96px"
                  className="object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-xl font-semibold text-neutral-500 sm:text-2xl">
                  {authorDisplayName(article.author, lang).charAt(0).toUpperCase()}
                </div>
              )}
            </div>
            <p className="mt-2 line-clamp-2 text-[15px] leading-snug sm:mt-4 sm:text-lg font-extrabold text-neutral-900 transition-colors group-hover:text-brand group-hover:underline">
              {pickBilingual(article.title, article.title_np, lang)}
            </p>
            <Subheading article={article} lang={lang} className="mt-1 line-clamp-2 text-[13px] leading-snug sm:text-sm" />
            <p className="mt-2 border-b-2 border-brand pb-0.5 text-[13px] font-semibold sm:mt-3 sm:text-sm text-neutral-800 dark:text-neutral-200">
              {authorDisplayName(article.author, lang)}
            </p>
            <p className="mt-1 text-xs text-neutral-500 sm:mt-1.5">{formatRelativeTime(article.published_at, lang)}</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
