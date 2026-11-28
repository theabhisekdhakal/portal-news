import Image from 'next/image';
import Link from 'next/link';
import type { NewsListItem } from '@/features/news/types';
import { editionHref, type Edition } from '@/lib/edition';
import { formatRelativeTime, pickBilingual, type Lang } from '@/lib/format';
import { CoverPlaceholder } from './CoverPlaceholder';

function FillerItem({ article, lang, edition }: { article: NewsListItem; lang: Lang; edition: Edition }) {
  return (
    <Link
      href={editionHref(edition, `/news/${article.slug}`)}
      className="group -mx-2 flex items-start gap-4 rounded-lg p-2 transition-colors hover:bg-neutral-50"
    >
      <div className="relative aspect-[16/10] w-32 shrink-0 overflow-hidden rounded-md bg-neutral-100">
        {article.cover_image ? (
          <Image
            src={article.cover_image}
            alt={article.title}
            fill
            sizes="128px"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <CoverPlaceholder categorySlug={article.category.slug} />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold tracking-wide text-brand uppercase">
          {pickBilingual(article.category.name, article.category.name_np, lang)}
        </p>
        <p className="mt-1 line-clamp-2 text-base leading-snug font-bold text-neutral-900 transition-colors group-hover:text-brand">
          {pickBilingual(article.title, article.title_np, lang)}
        </p>
        <p className="mt-1 text-xs text-neutral-500">{formatRelativeTime(article.published_at, lang)}</p>
      </div>
    </Link>
  );
}

/** Fills whatever height the article column has left beside a taller sidebar
 * (desktop only — on mobile the sidebar stacks below, so there's no gap). It
 * must be the last child of a `flex flex-col` column that the grid stretches
 * to the sidebar's height; it takes the remaining space via `flex-1`.
 *
 * Stories are grouped into rows (two per row from xl, read left → right) and
 * the rows are stacked in a column-wise wrapping flexbox: a row that doesn't
 * fully fit wraps into a column past the right edge and is clipped, so only
 * whole rows show — columns stay aligned and there's never a half-cut card —
 * and no gap means nothing shows. The heading travels with the first row so it
 * never appears alone. */
export function GapFillerNews({ items, lang, edition }: { items: NewsListItem[]; lang: Lang; edition: Edition }) {
  if (items.length === 0) return null;

  const rows: NewsListItem[][] = [];
  for (let i = 0; i < items.length; i += 2) rows.push(items.slice(i, i + 2));

  const rowClass = 'grid w-full shrink-0 grid-cols-1 gap-x-8 border-b border-neutral-200 py-3 xl:grid-cols-2';

  return (
    <section className="relative hidden flex-1 overflow-hidden lg:block">
      <div className="absolute inset-x-0 top-10 bottom-0 flex flex-col flex-wrap content-start overflow-hidden">
        {rows.map((row, i) => (
          <div key={row[0].id} className="w-full shrink-0">
            {i === 0 && (
              <h2 className="border-b-2 border-brand pb-1.5 text-xl font-extrabold tracking-wide text-neutral-900 uppercase sm:text-2xl">
                {pickBilingual('More News', 'थप समाचार', lang)}
              </h2>
            )}
            <div className={rowClass}>
              {row.map((article) => (
                <FillerItem key={article.id} article={article} lang={lang} edition={edition} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
