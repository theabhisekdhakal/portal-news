// Mirrors backend/ads/serializers.py

import type { ApiEdition } from '@/lib/edition';

export type AdSlot = 'home_top' | 'home_side' | 'article_inline' | 'article_bottom';

/** Read-only, computed by Django (`Advertisement.display_status`) with the same
 * date rule the public ad endpoints filter by — only `running` ads are shown. */
export type AdDisplayStatus = 'scheduled' | 'running' | 'ended' | 'paused';

export interface Advertisement {
  id: number;
  ward: number | null;
  edition: ApiEdition;
  slot: AdSlot;
  image: string | null;
  /** Display size in CSS px chosen by the superadmin; both null = fill the slot. */
  width: number | null;
  height: number | null;
  link_url: string;
  advertiser: string;
  is_active: boolean;
  start_date: string;
  end_date: string;
  impressions: number;
  clicks: number;
  display_status: AdDisplayStatus;
}

/** Writable fields per AdvertisementSerializer (impressions/clicks are read-only). */
export interface AdWritePayload {
  ward?: number | null;
  edition: ApiEdition;
  slot: AdSlot;
  /** The banner file — `image` is a Django ImageField, so it travels as
   * multipart (lib/api-client.ts#toRequestBody). Required on create;
   * `undefined` on an update leaves the current banner in place. */
  image?: File;
  /** Set both or neither (Django rejects just one). */
  width?: number | null;
  height?: number | null;
  link_url: string;
  advertiser: string;
  is_active: boolean;
  start_date: string;
  end_date: string;
}
