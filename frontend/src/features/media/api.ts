import { ApiError, apiFetch, toRequestBody } from '@/lib/api-client';
import { toApiEdition, type Edition } from '@/lib/edition';
import type { Paginated } from '@/types/api';
import type { MediaDetail, MediaListItem, MediaType, PhotoComment, PhotoOfTheDay, PhotoOfTheDayWritePayload } from './types';

export function getMediaList({ edition, ...filters }: { edition: Edition; type?: MediaType; page?: number }) {
  return apiFetch<Paginated<MediaListItem>>('media/', {
    searchParams: { edition: toApiEdition(edition), ...filters },
    next: { revalidate: 300 },
  });
}

export function getMediaDetail(id: number, edition: Edition) {
  return apiFetch<MediaDetail>(`media/${id}/`, {
    searchParams: { edition: toApiEdition(edition) },
    next: { revalidate: 300 },
  });
}

/** A logged-in reader's fetch carries their own `liked` flag, so it can't be
 * shared through the data cache; anonymous fetches can. */
function photoCaching(accessToken?: string) {
  return accessToken ? { accessToken, cache: 'no-store' as const } : { next: { revalidate: 300 } };
}

async function nullOn404<T>(request: Promise<T>): Promise<T | null> {
  try {
    return await request;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

/** The most recently published photo. Resolves to `null` (not an error) when
 * the edition has no photos at all yet. */
export function getPhotoOfTheDay(edition: Edition, accessToken?: string): Promise<PhotoOfTheDay | null> {
  return nullOn404(
    apiFetch<PhotoOfTheDay>('photo-of-the-day/today/', {
      searchParams: { edition: toApiEdition(edition) },
      ...photoCaching(accessToken),
    }),
  );
}

/** One published photo; `null` if it doesn't exist or isn't published yet. */
export function getPhotoById(id: number, edition: Edition, accessToken?: string): Promise<PhotoOfTheDay | null> {
  return nullOn404(
    apiFetch<PhotoOfTheDay>(`photo-of-the-day/${id}/`, {
      searchParams: { edition: toApiEdition(edition) },
      ...photoCaching(accessToken),
    }),
  );
}

/** Published photos, newest first. Scheduled ones are never included. */
export function getPhotoOfTheDayArchive({ edition, page }: { edition: Edition; page?: number }) {
  return apiFetch<Paginated<PhotoOfTheDay>>('photo-of-the-day/', {
    searchParams: { edition: toApiEdition(edition), page },
    next: { revalidate: 300 },
  });
}

/** Every comment on a photo, newest first (unpaginated). Public. */
export function getPhotoComments(id: number) {
  return apiFetch<PhotoComment[]>(`photo-of-the-day/${id}/comments/`, {
    next: { revalidate: 60 },
  });
}

/** Logged-in readers only. Goes live immediately — no review queue. */
export function postPhotoComment(id: number, body: string, accessToken: string) {
  return apiFetch<PhotoComment>(`photo-of-the-day/${id}/comments/`, {
    method: 'POST',
    body: { body },
    accessToken,
    cache: 'no-store',
  });
}

/** POST likes, DELETE unlikes — both idempotent. Logged-in readers only. */
export function setPhotoLiked(id: number, liked: boolean, accessToken: string) {
  return apiFetch<{ liked: boolean; like_count: number }>(`photo-of-the-day/${id}/like/`, {
    method: liked ? 'POST' : 'DELETE',
    accessToken,
    cache: 'no-store',
  });
}

/** GET /photo-of-the-day/all/ — superadmin management list: both editions,
 * scheduled (future-dated) photos included. */
export function listAllPhotosOfTheDay(accessToken: string) {
  return apiFetch<Paginated<PhotoOfTheDay>>('photo-of-the-day/all/', {
    searchParams: { page_size: 100 },
    accessToken,
    cache: 'no-store',
  });
}

/** POST /photo-of-the-day/ — superadmin only (Django enforces it). Multipart. */
export function createPhotoOfTheDay(payload: PhotoOfTheDayWritePayload, accessToken: string) {
  return apiFetch<PhotoOfTheDay>('photo-of-the-day/', {
    method: 'POST',
    body: toRequestBody(payload),
    accessToken,
    cache: 'no-store',
  });
}

export function deletePhotoOfTheDay(id: number, accessToken: string) {
  return apiFetch<void>(`photo-of-the-day/${id}/`, {
    method: 'DELETE',
    accessToken,
    cache: 'no-store',
  });
}
