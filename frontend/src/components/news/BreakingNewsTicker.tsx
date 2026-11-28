'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { NewsListItem } from '@/features/news/types';
import { pickBilingual, type Lang } from '@/lib/format';
import { editionHref, type Edition } from '@/lib/edition';

/** Crawl speed in pixels per second — constant regardless of how many/long the
 * headlines are, so the text always moves at the same readable TV pace. */
const CRAWL_SPEED_PX_PER_S = 60;

/** A TV-style news crawl: every breaking headline, newest first, scrolls
 * continuously right-to-left at a slow constant speed, then loops seamlessly.
 * The headline group is repeated enough times to always fill the bar, and the
 * track moves exactly one group-width per cycle so the seam is invisible.
 * Hovering/focusing pauses it; reduced-motion readers get a static,
 * horizontally scrollable row instead. */
export function BreakingNewsTicker({ items, lang, edition }: { items: NewsListItem[]; lang: Lang; edition: Edition }) {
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
      className="flex shrink-0 items-center"
    >
      {items.map((item) => (
        <span key={item.id} className="flex shrink-0 items-center">
          <Link
            href={editionHref(edition, `/news/${item.slug}`)}
            tabIndex={copy === 0 ? undefined : -1}
            className="px-3 text-sm font-medium whitespace-nowrap text-brand hover:underline sm:px-4 sm:text-xl"
          >
            {pickBilingual(item.title, item.title_np, lang)}
          </Link>
          <span aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-brand" />
        </span>
      ))}
    </div>
  );

  return (
    <div
      ref={containerRef}
      className="group/crawl min-w-0 flex-1 overflow-hidden py-3 motion-reduce:overflow-x-auto sm:py-4"
    >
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
