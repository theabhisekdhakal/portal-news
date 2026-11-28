import type { NewsDetail, NewsListItem } from '@/features/news/types';
import { pickBilingual, type Lang } from '@/lib/format';

/** An article's subheading (deck), rendered directly under its headline —
 * on the article page and on every news card, so it always reads as the
 * second line of the headline. Renders nothing when the article has none
 * (a breaking headline, or one written before subheadings existed). */
export function Subheading({
  article,
  lang,
  className,
}: {
  article: Pick<NewsListItem | NewsDetail, 'subheading' | 'subheading_np'>;
  lang: Lang;
  /** Size, spacing and line clamp for where it sits — the colour is shared. */
  className: string;
}) {
  const text = pickBilingual(article.subheading, article.subheading_np, lang).trim();
  if (!text) return null;
  return <p className={`text-neutral-600 dark:text-neutral-400 ${className}`}>{text}</p>;
}
