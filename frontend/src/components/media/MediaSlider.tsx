'use client';

import type { MediaListItem } from '@/features/media/types';
import type { Lang } from '@/lib/format';
import type { Edition } from '@/lib/edition';
import { useAutoScrollCarousel } from '@/lib/useAutoScrollCarousel';
import { MediaCard } from './MediaCard';

const CARD_WIDTH_CLASS = 'w-56 shrink-0 snap-start sm:w-64';

/** Horizontal scroll-snap, self-scrolling carousel for the homepage's
 * Podcasts & Videos row — see lib/useAutoScrollCarousel.ts. Still swipeable
 * by hand (touch/trackpad). */
export function MediaSlider({ items, lang = 'en', edition }: { items: MediaListItem[]; lang?: Lang; edition: Edition }) {
  const { trackRef, setCardRef, trackHandlers } = useAutoScrollCarousel(items.length);

  return (
    <div
      ref={trackRef}
      {...trackHandlers}
      className="flex snap-x snap-mandatory gap-8 overflow-x-auto scroll-smooth pb-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {items.map((item, i) => (
        <div key={item.id} ref={setCardRef(i)} className={CARD_WIDTH_CLASS}>
          <MediaCard item={item} lang={lang} edition={edition} />
        </div>
      ))}
    </div>
  );
}
