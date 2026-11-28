// Mirrors backend/media_content/serializers.py

import type { AuthorSummary } from '@/features/news/types';
import type { ApiEdition } from '@/lib/edition';

export type MediaType = 'podcast' | 'radio' | 'tv' | 'video';

export interface MediaListItem {
  id: number;
  type: MediaType;
  title: string;
  title_np: string;
  edition: ApiEdition;
  thumbnail: string | null;
  duration: number | null;
  published_at: string;
}

export interface MediaDetail extends MediaListItem {
  file_url: string | null;
  stream_url: string | null;
  created_at: string;
  updated_at: string;
}

/** Just the image, where it was taken and when it went up — no title or caption. */
export interface PhotoOfTheDay {
  id: number;
  edition: ApiEdition;
  image: string;
  location: string;
  location_np: string;
  published_at: string;
  like_count: number;
  comment_count: number;
  /** Whether the reader whose token fetched it has liked it — always false anonymously. */
  liked: boolean;
}

/** Superadmin-only create (multipart, `image` required). */
export interface PhotoOfTheDayWritePayload {
  edition: ApiEdition;
  image: File;
  location: string;
  location_np: string;
  /** Omit to publish now; a future time schedules it. */
  published_at?: string;
}

export interface PhotoComment {
  id: number;
  photo: number;
  user: AuthorSummary;
  body: string;
  created_at: string;
}
