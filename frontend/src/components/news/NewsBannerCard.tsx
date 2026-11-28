import Image from 'next/image';
import Link from 'next/link';
import { CoverPlaceholder } from '@/components/news/CoverPlaceholder';
import type { NewsListItem } from '@/features/news/types';
import { authorDisplayName, formatShortDateTime, pickBilingual, type Lang } from '@/lib/format';
import { SiteMark } from '@/components/layout/SiteMark';
import { editionHref, type Edition } from '@/lib/edition';
import { Subheading } from './Subheading';

/** One full-width banner card — reporter byline (name, then publish date/time),
 * headline and excerpt on top, with the photo below them rather than the text overlaid on it. Shared with any other homepage section that should read as
 * "banner news" (see EditorialSection's `variant="banner"`). */
export function NewsBannerCard({
  article,
  lang = 'en',
  edition,
  priority = false,
  label,
}: {
  article: NewsListItem;
  lang?: Lang;
  edition: Edition;
  priority?: boolean;
  /** Tag shown centered above the headline (e.g. "Editorial"); replaces the top byline, which then moves below the excerpt. */
  label?: string;
}) {
  const authorName = authorDisplayName(article.author, lang);
  // The photo and date are sized in px, not rem: globals.css scales rem to 75% on laptop
  // widths, which left them too small to read there.
  const publishedAt = (
    <time dateTime={article.published_at ?? undefined} className="block text-[12px] text-neutral-500 sm:text-[13px]">
      {formatShortDateTime(article.published_at, lang)}
    </time>
  );
  // Superadmin posts carry the site's masthead; reporters get avatar + name. Either way the
  // publish date/time sits directly under the name.
  const byline = article.author.is_superadmin ? (
    <SiteMark subtitle={publishedAt} lang={lang} />
  ) : (
    <div className="flex min-w-0 items-center gap-2 leading-tight sm:gap-3">
      {article.author.avatar ? (
        <Image
          src={article.author.avatar}
          alt={authorName}
          width={48}
          height={48}
          className="h-[36px] w-[36px] shrink-0 rounded-full object-cover sm:h-[48px] sm:w-[48px]"
        />
      ) : (
        <span
          aria-hidden
          className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-full bg-brand text-[15px] font-bold text-white sm:h-[48px] sm:w-[48px] sm:text-[18px]"
        >
          {authorName.charAt(0).toUpperCase()}
        </span>
      )}
      <div className="min-w-0">
        {/* Same type as the SiteMark wordmark, so reporter and masthead bylines match. */}
        <p className="truncate text-sm font-extrabold sm:text-lg tracking-tight text-neutral-950 dark:text-white">{authorName}</p>
        {publishedAt}
      </div>
    </div>
  );

  return (
    <Link
      href={editionHref(edition, `/news/${article.slug}`)}
      className="group flex w-full flex-col overflow-hidden border-y border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950"
    >
      {/* Rendered first for the priority markup, but shown below the text via `order`.
          The photo is fixed at 1094.97×604.41px, centered, and scales down proportionally
          on screens narrower than that. */}
      <div className="order-2 w-full px-4 sm:px-6 lg:px-10 xl:px-14">
        <div className="relative mx-auto w-full max-w-[1094.97px] overflow-hidden bg-neutral-100 aspect-video lg:aspect-[1094.97/604.41]">
          {article.cover_image ? (
            <Image
              src={article.cover_image}
              alt={article.title}
              fill
              sizes="(min-width: 1095px) 1095px, 100vw"
              className="object-cover transition-transform duration-300 group-hover:scale-105"
              priority={priority}
            />
          ) : (
            <CoverPlaceholder categorySlug={article.category.slug} />
          )}
        </div>
      </div>

      {/* Banner news (no label) keeps a tight gap between the headline and the photo. */}
      <div className={`order-1 flex min-w-0 flex-col px-4 pt-4 sm:px-6 sm:pt-5 lg:px-10 xl:px-14 ${label ? 'pb-6 sm:pb-8 lg:pb-10' : 'pb-4 sm:pb-5 lg:pb-6'}`}>
        {label ? (
          <span className="mb-3 self-center rounded-sm bg-brand px-5 py-2 text-base font-bold tracking-wide text-white uppercase sm:text-xl">
            {label}
          </span>
        ) : (
          <div className="mb-3">{byline}</div>
        )}
        {/* Same width cap and type scale as the article page's headline, so banner news and
            Editorial both wrap onto the same (two) lines here as on the article itself. */}
        <h2 className="mx-auto w-full max-w-6xl text-center text-xl leading-snug sm:line-clamp-2 sm:leading-tight font-bold text-neutral-950 transition-colors hover:text-brand sm:text-3xl lg:text-4xl dark:text-white dark:hover:text-brand">
          {pickBilingual(article.title, article.title_np, lang)}
        </h2>
        <Subheading
          article={article}
          lang={lang}
          className="mx-auto mt-3 line-clamp-2 w-full max-w-4xl text-center text-base leading-relaxed sm:text-lg"
        />

        {label && <div className="mt-4 border-t border-neutral-200 pt-3 dark:border-neutral-800">{byline}</div>}
      </div>
    </Link>
  );
}
