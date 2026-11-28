import Link from 'next/link';
import type { NewsListItem } from '@/features/news/types';
import { formatRelativeTime, pickBilingual, type Lang } from '@/lib/format';
import { editionHref, type Edition } from '@/lib/edition';

/** Compact, image-less headline row for the "More top stories" sidebar list —
 * mirrors the dense text-only list BBC News uses next to its lead story. */
export function HeadlineItem({ article, lang = 'en', edition }: { article: NewsListItem; lang?: Lang; edition: Edition }) {
  return (
    <li className="py-3">
      <Link href={editionHref(edition, `/news/${article.slug}`)} className="group block hover:underline">
        <p className="text-base leading-snug font-bold text-neutral-900 transition-colors group-hover:text-brand">
          {pickBilingual(article.title, article.title_np, lang)}
        </p>
      </Link>
      <p className="mt-1 text-xs text-neutral-500">
        {pickBilingual(article.category.name, article.category.name_np, lang)} · {formatRelativeTime(article.published_at, lang)}
      </p>
    </li>
  );
}
