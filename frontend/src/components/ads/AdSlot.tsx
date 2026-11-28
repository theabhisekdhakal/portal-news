import { getAds } from '@/features/ads/api';
import type { AdSlot as AdSlotName } from '@/features/ads/types';
import type { Edition } from '@/lib/edition';
import { safely } from '@/lib/safe';
import { AdLink } from './AdLink';
import type { AdSize } from './sizes';

/** An ad position on the page. It renders only while the superadmin has a
 * live ad placed for `slot` (Ad slots in the admin dashboard) — with none,
 * it renders nothing at all, no placeholder. "Live" is backend ads/views.py's
 * active + date-window filter (features/ads/api.ts#getAds), so a paused,
 * expired or deleted ad makes the slot disappear.
 *
 * `index` picks which of the slot's live ads to show, so several positions on
 * one page can share a slot without repeating the same ad. A position whose
 * index is past the slot's ad count renders nothing rather than repeating an
 * earlier ad. */
export async function AdSlot({
  slot,
  edition,
  className,
  size = 'default',
  index = 0,
}: {
  slot: AdSlotName;
  edition: Edition;
  className?: string;
  size?: AdSize;
  index?: number;
}) {
  const ads = await safely(getAds(slot, edition), { count: 0, next: null, previous: null, results: [] });
  const ad = ads.results[index];
  if (!ad) return null;

  return (
    <div className={`overflow-hidden rounded-md border border-neutral-200 bg-neutral-50 ${className ?? ''}`}>
      <AdLink ad={ad} size={size} />
    </div>
  );
}
