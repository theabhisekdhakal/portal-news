import Image from 'next/image';
import Link from 'next/link';
import { CoverPlaceholder } from '@/components/news/CoverPlaceholder';
import type { NewsListItem } from '@/features/news/types';
import { formatRelativeTime, pickBilingual, type Lang } from '@/lib/format';
import { editionHref, type Edition } from '@/lib/edition';
import { Subheading } from './Subheading';

/** The homepage's vertical story card: photo on top, headline and time below.
 * Used by CategoryRow and the category pages' grid. */
export function NewsGridCard({
  article,
  lang = 'en',
  edition,
  sizes,
  compact = false,
}: {
  article: NewsListItem;
  lang?: Lang;
  edition: Edition;
  /** `next/image` sizes for the grid this card sits in. */
  sizes: string;
  /** Smaller text/spacing below `sm`, for a two-per-row phone grid (the article page's rows). */
  compact?: boolean;
}) {
  return (
    <Link href={editionHref(edition, `/news/${article.slug}`)} className="group block">
      <div className="relative w-full overflow-hidden rounded-lg bg-neutral-100 aspect-video">
        {article.cover_image ? (
          <Image
            src={article.cover_image}
            alt={article.title}
            fill
            sizes={sizes}
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <CoverPlaceholder categorySlug={article.category.slug} />
        )}
      </div>
      <h3
        className={`line-clamp-2 leading-snug sm:mt-6 sm:text-lg font-extrabold text-neutral-900 transition-colors group-hover:text-brand group-hover:underline ${
          compact ? 'mt-2 text-sm' : 'mt-3 text-base'
        }`}
      >
        {pickBilingual(article.title, article.title_np, lang)}
      </h3>
      {/* Half-width phone cards have no room for the subheading — headline and time only. */}
      <Subheading
        article={article}
        lang={lang}
        className={`mt-1.5 line-clamp-2 text-sm leading-snug ${compact ? 'hidden sm:block' : ''}`}
      />
      <p className={`text-xs text-neutral-500 sm:mt-3 ${compact ? 'mt-1' : 'mt-3'}`}>{formatRelativeTime(article.published_at, lang)}</p>
    </Link>
  );
}
