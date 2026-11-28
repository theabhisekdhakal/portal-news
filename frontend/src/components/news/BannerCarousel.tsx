import type { NewsListItem } from '@/features/news/types';
import type { Lang } from '@/lib/format';
import type { Edition } from '@/lib/edition';
import { NewsBannerCard } from './NewsBannerCard';

/** Homepage banner — the 3 newest "Banner news" stories (`getBannerNews`), stacked vertically and all
 * visible at once. Static server-rendered layout: no auto-rotation, so the
 * page doesn't change shape after it first opens. */
export function BannerCarousel({ items, lang = 'en', edition }: { items: NewsListItem[]; lang?: Lang; edition: Edition }) {
  const banners = items.slice(0, 3);
  if (banners.length === 0) return null;

  return (
    <div className="mb-6 flex w-full flex-col gap-16">
      {banners.map((article, i) => (
        <NewsBannerCard key={article.id} article={article} lang={lang} edition={edition} priority={i === 0} />
      ))}
    </div>
  );
}
