'use client';

import { useEffect, useRef, useState } from 'react';

const AUTO_SCROLL_INTERVAL_MS = 3500;

/** Drives a horizontally-scrolling card track that auto-advances on a timer,
 * looping back to the first card after the last, instead of relying on the
 * reader to click through dots. Pauses while a pointer/touch is on it so it
 * doesn't fight a reader who's actively scrolling by hand.
 *
 * Scrolls the track's own `scrollLeft` (never `scrollIntoView`) — the latter
 * can also scroll the whole page vertically to bring the row fully on-screen,
 * which yanks the page down mid-scroll (see MediaSlider's original bug). */
export function useAutoScrollCarousel(itemCount: number) {
  const trackRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const activeIndexRef = useRef(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    let frame = 0;
    function onScroll() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!track) return;
        let closest = 0;
        let closestDistance = Infinity;
        cardRefs.current.forEach((card, i) => {
          if (!card) return;
          const distance = Math.abs(card.offsetLeft - track.scrollLeft);
          if (distance < closestDistance) {
            closestDistance = distance;
            closest = i;
          }
        });
        activeIndexRef.current = closest;
      });
    }

    track.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      track.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    if (paused || itemCount < 2) return;
    const id = setInterval(() => {
      const track = trackRef.current;
      const next = (activeIndexRef.current + 1) % itemCount;
      const card = cardRefs.current[next];
      if (!track || !card) return;
      track.scrollTo({ left: card.offsetLeft, behavior: 'smooth' });
    }, AUTO_SCROLL_INTERVAL_MS);
    return () => clearInterval(id);
  }, [paused, itemCount]);

  return {
    trackRef,
    setCardRef: (i: number) => (el: HTMLDivElement | null) => { cardRefs.current[i] = el; },
    trackHandlers: {
      onMouseEnter: () => setPaused(true),
      onMouseLeave: () => setPaused(false),
      onTouchStart: () => setPaused(true),
      onTouchEnd: () => setPaused(false),
    },
  };
}
