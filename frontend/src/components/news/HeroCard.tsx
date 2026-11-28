import Image from 'next/image';
import Link from 'next/link';
import { CoverPlaceholder } from '@/components/news/CoverPlaceholder';
import type { NewsListItem } from '@/features/news/types';
import { authorDisplayName, formatRelativeTime, pickBilingual, type Lang } from '@/lib/format';
import { editionHref, type Edition } from '@/lib/edition';
import { ScopeBadge } from './ScopeBadge';
import { Subheading } from './Subheading';

/** The lead story on the homepage — BBC-style: full-width image, big headline. */
export function HeroCard({ article, lang = 'en', edition }: { article: NewsListItem; lang?: Lang; edition: Edition }) {
  return (
    <Link href={editionHref(edition, `/news/${article.slug}`)} className="group block">
      <div className="relative w-full overflow-hidden rounded-md bg-neutral-100 aspect-video">
        {article.cover_image ? (
          <Image
            src={article.cover_image}
            alt={article.title}
            fill
            sizes="(min-width: 1024px) 66vw, 100vw"
            className="object-cover"
            priority
          />
        ) : (
          <CoverPlaceholder categorySlug={article.category.slug} />
        )}
      </div>
      <div className="mt-3 flex items-center gap-2 text-xs text-neutral-500">
        <ScopeBadge scope={article.scope_level} />
        <span>{pickBilingual(article.category.name, article.category.name_np, lang)}</span>
      </div>
      <h2 className="mt-2 text-3xl leading-tight font-bold text-neutral-950 transition-colors group-hover:text-brand group-hover:underline sm:text-4xl">
        {pickBilingual(article.title, article.title_np, lang)}
      </h2>
      <Subheading article={article} lang={lang} className="mt-2 line-clamp-3 text-lg leading-snug" />
      <p className="mt-3 text-sm text-neutral-500">
        {authorDisplayName(article.author, lang)} · {formatRelativeTime(article.published_at, lang)}
      </p>
    </Link>
  );
}
