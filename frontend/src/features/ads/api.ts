import { apiFetch, toRequestBody } from '@/lib/api-client';
import { toApiEdition, type Edition } from '@/lib/edition';
import type { Paginated } from '@/types/api';
import type { AdSlot, AdWritePayload, Advertisement } from './types';

/** Ads a reader can see right now: switched on and inside their date window
 * (backend/ads/views.py filters both). */
export function getAds(slot: AdSlot, edition: Edition) {
  return apiFetch<Paginated<Advertisement>>('ads/', {
    searchParams: { slot, edition: toApiEdition(edition) },
    next: { revalidate: 300 },
  });
}

export function trackAdClick(id: number) {
  return apiFetch<{ clicks: number }>(`ads/${id}/click/`, {
    method: 'POST',
    cache: 'no-store',
  });
}

/** GET /ads/all/ — superadmin management list: paused and out-of-window ads
 * included, both editions. */
export function listAllAds(accessToken: string) {
  return apiFetch<Paginated<Advertisement>>('ads/all/', {
    searchParams: { page_size: 100 },
    accessToken,
    cache: 'no-store',
  });
}

/** One ad for the superadmin edit page, paused and out-of-window included.
 * `GET /ads/{id}/` only returns live ads (backend/ads/views.py PUBLIC_ACTIONS),
 * so this looks the ad up in the `ads/all/` list instead. */
export async function getAdForAdmin(id: number, accessToken: string): Promise<Advertisement | null> {
  const ads = await listAllAds(accessToken);
  return ads.results.find((ad) => ad.id === id) ?? null;
}

/** POST /ads/ — superadmin only. Always multipart: `image` is a required file. */
export function createAd(payload: AdWritePayload, accessToken: string) {
  return apiFetch<Advertisement>('ads/', {
    method: 'POST',
    body: toRequestBody(payload),
    accessToken,
    cache: 'no-store',
  });
}

export function updateAd(id: number, payload: Partial<AdWritePayload>, accessToken: string) {
  return apiFetch<Advertisement>(`ads/${id}/`, {
    method: 'PATCH',
    body: toRequestBody(payload),
    accessToken,
    cache: 'no-store',
  });
}

export function deleteAd(id: number, accessToken: string) {
  return apiFetch<void>(`ads/${id}/`, {
    method: 'DELETE',
    accessToken,
    cache: 'no-store',
  });
}
