'use client';

import Image from 'next/image';
import { useTransition } from 'react';
import { trackAdClickAction } from '@/features/ads/actions';
import type { Advertisement } from '@/features/ads/types';
import { AD_HEIGHT_CLASS, type AdSize } from './sizes';

export function AdLink({ ad, size = 'default' }: { ad: Advertisement; size?: AdSize }) {
  const [, startTransition] = useTransition();

  return (
    <a
      href={ad.link_url}
      target="_blank"
      rel="noopener noreferrer sponsored"
      onClick={() => startTransition(() => { trackAdClickAction(ad.id); })}
      className="block"
    >
      {ad.image && ad.width && ad.height ? (
        // Superadmin-chosen size: never wider than the slot, and the aspect
        // ratio holds as it shrinks on narrow screens.
        <div className="mx-auto w-full bg-neutral-100" style={{ maxWidth: ad.width }}>
          <Image
            src={ad.image}
            alt={ad.advertiser}
            width={ad.width}
            height={ad.height}
            sizes={`(max-width: ${ad.width}px) 100vw, ${ad.width}px`}
            className="h-auto w-full object-cover"
            style={{ aspectRatio: `${ad.width} / ${ad.height}` }}
          />
        </div>
      ) : ad.image ? (
        <div className={`relative w-full bg-neutral-100 ${AD_HEIGHT_CLASS[size]}`}>
          <Image src={ad.image} alt={ad.advertiser} fill sizes="400px" className="object-cover" />
        </div>
      ) : (
        <div className="p-4 text-center text-sm font-medium text-neutral-600">{ad.advertiser}</div>
      )}
    </a>
  );
}
