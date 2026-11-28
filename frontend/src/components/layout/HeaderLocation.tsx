'use client';

import { pickBilingual, type Lang } from '@/lib/format';
import { requestPreciseLocation, useLocationPermission, useReaderPlace, useReaderPosition } from '@/lib/reader-position';

/**
 * Header "📍" label showing where the reader is right now — a guess from their IP straight away,
 * replaced by the browser's live location once they allow it. Clicking it is what asks for that
 * permission (browsers auto-block sites that prompt on page load); once granted it updates on its
 * own, including on later visits. It keeps the generic "My location" label until a place is known.
 */
export function HeaderLocation({
  lang,
  className = 'hidden max-w-[14rem] items-center gap-1 p-2 lg:flex',
}: {
  lang: Lang;
  /** Layout/visibility — the default is the desktop header's; the mobile scroll row passes its own. */
  className?: string;
}) {
  const place = useReaderPlace();
  const position = useReaderPosition();
  const permission = useLocationPermission();
  const t = (en: string, np: string) => pickBilingual(en, np, lang);
  const label = place ? pickBilingual(place.nameEn, place.name, lang) : t('My location', 'मेरो स्थान');

  const hint =
    permission === 'denied'
      ? t(
          'Location is blocked for this site — allow it from the lock icon in the address bar.',
          'यो साइटको लागि स्थान बन्द छ — ठेगाना पट्टीको ताला आइकनबाट अनुमति दिनुहोस्।',
        )
      : position?.source === 'gps'
        ? label
        : t('Use my precise location', 'मेरो सही स्थान प्रयोग गर्नुहोस्');

  return (
    <button
      type="button"
      onClick={requestPreciseLocation}
      title={hint}
      aria-label={hint}
      className={`cursor-pointer hover:text-brand ${className}`}
    >
      <span aria-hidden>📍</span>
      <span className="truncate">{label}</span>
    </button>
  );
}
