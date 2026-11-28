import Image from 'next/image';
import Link from 'next/link';
import { CoverPlaceholder } from '@/components/news/CoverPlaceholder';
import type { NewsListItem } from '@/features/news/types';
import { authorDisplayName, formatCount, formatRelativeTime, pickBilingual, plural, type Lang } from '@/lib/format';
import { editionHref, type Edition } from '@/lib/edition';
import { ScopeBadge } from './ScopeBadge';
import { Subheading } from './Subheading';

export function NewsCard({ article, lang = 'en', edition }: { article: NewsListItem; lang?: Lang; edition: Edition }) {
  return (
    <article className="flex gap-4 border-b border-neutral-200 py-4 last:border-0">
      <Link
        href={editionHref(edition, `/news/${article.slug}`)}
        className="relative h-20 w-28 shrink-0 overflow-hidden rounded-md bg-neutral-100 sm:h-28 sm:w-44"
      >
        {article.cover_image ? (
          <Image src={article.cover_image} alt={article.title} fill sizes="(min-width: 640px) 176px, 112px" className="object-cover" />
        ) : (
          <CoverPlaceholder categorySlug={article.category.slug} />
        )}
      </Link>
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
          <ScopeBadge scope={article.scope_level} />
          <span>{pickBilingual(article.category.name, article.category.name_np, lang)}</span>
          <span aria-hidden>·</span>
          <time dateTime={article.published_at ?? undefined}>{formatRelativeTime(article.published_at, lang)}</time>
        </div>
        <Link href={editionHref(edition, `/news/${article.slug}`)} className="line-clamp-2 text-base leading-snug font-bold sm:text-lg text-neutral-900 transition-colors hover:text-brand hover:underline">
          {pickBilingual(article.title, article.title_np, lang)}
        </Link>
        <Subheading article={article} lang={lang} className="line-clamp-2 text-sm leading-snug" />
        <p className="text-sm text-neutral-500">
          {authorDisplayName(article.author, lang)} · {formatCount(article.views, lang)}{' '}
          {plural(article.views, 'view', 'views', lang, 'भ्युज')}
        </p>
      </div>
    </article>
  );
}
