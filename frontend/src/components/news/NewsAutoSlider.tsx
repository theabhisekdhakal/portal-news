'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { CoverPlaceholder } from '@/components/news/CoverPlaceholder';
import type { NewsListItem } from '@/features/news/types';
import { formatRelativeTime, pickBilingual, type Lang } from '@/lib/format';
import { editionHref, type Edition } from '@/lib/edition';
import { Subheading } from './Subheading';

/** Crawl speed in pixels per second — slower than the breaking bar's text,
 * since these are whole cards the reader has to take in. */
const CRAWL_SPEED_PX_PER_S = 40;

/** The "Trending Now" strip at the end of the homepage's category rows: the
 * cards crawl continuously right-to-left and loop seamlessly, the same way
 * the breaking bar does (BreakingNewsTicker, `.breaking-crawl` in
 * globals.css). Hovering/focusing pauses it; reduced-motion readers get a
 * static, horizontally scrollable row instead. */
export function NewsAutoSlider({ items, lang = 'en', edition }: { items: NewsListItem[]; lang?: Lang; edition: Edition }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<HTMLDivElement>(null);
  const [groupWidth, setGroupWidth] = useState(0);
  const [repeats, setRepeats] = useState(2);

  useEffect(() => {
    const container = containerRef.current;
    const group = groupRef.current;
    if (!container || !group) return;
    const measure = () => {
      const gw = group.offsetWidth;
      if (gw === 0) return;
      setGroupWidth(gw);
      // Enough copies that the visible area is always covered while the track
      // slides one group-width to the left.
      setRepeats(Math.max(2, Math.ceil(container.offsetWidth / gw) + 1));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    observer.observe(group);
    return () => observer.disconnect();
  }, [items, lang]);

  const group = (copy: number) => (
    <div
      key={copy}
      ref={copy === 0 ? groupRef : undefined}
      aria-hidden={copy !== 0 || undefined}
      // Trailing padding keeps the gap between copies equal to the gap between cards.
      className="flex shrink-0 gap-6 pr-6"
    >
      {items.map((article) => (
        <Link
          key={article.id}
          href={editionHref(edition, `/news/${article.slug}`)}
          tabIndex={copy === 0 ? undefined : -1}
          className="group block w-64 shrink-0 sm:w-72"
        >
          <div className="relative aspect-video w-full overflow-hidden rounded-md bg-neutral-100">
            {article.cover_image ? (
              <Image
                src={article.cover_image}
                alt={copy === 0 ? article.title : ''}
                fill
                sizes="(min-width: 640px) 288px, 256px"
                className="object-cover"
              />
            ) : (
              <CoverPlaceholder categorySlug={article.category.slug} />
            )}
          </div>
          <h3 className="mt-3 line-clamp-2 text-base leading-snug font-extrabold text-neutral-900 transition-colors group-hover:text-brand group-hover:underline">
            {pickBilingual(article.title, article.title_np, lang)}
          </h3>
          <Subheading article={article} lang={lang} className="mt-1 line-clamp-2 text-sm leading-snug" />
          <p suppressHydrationWarning className="mt-2 text-xs text-neutral-500">
            {formatRelativeTime(article.published_at, lang)}
          </p>
        </Link>
      ))}
    </div>
  );

  return (
    <div ref={containerRef} className="group/crawl overflow-hidden pb-2 motion-reduce:overflow-x-auto">
      <div
        className="breaking-crawl flex w-max group-hover/crawl:[animation-play-state:paused] group-focus-within/crawl:[animation-play-state:paused] motion-reduce:animate-none"
        style={
          groupWidth
            ? ({
                '--crawl-distance': `${groupWidth}px`,
                animationDuration: `${groupWidth / CRAWL_SPEED_PX_PER_S}s`,
              } as CSSProperties)
            : { animationName: 'none' }
        }
      >
        {Array.from({ length: repeats }, (_, copy) => group(copy))}
      </div>
    </div>
  );
}
