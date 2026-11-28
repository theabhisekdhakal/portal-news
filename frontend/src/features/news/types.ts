// Mirrors backend/news/serializers.py

import type { ReporterProfile } from '@/features/accounts/types';
import type { ApiEdition } from '@/lib/edition';

export interface AuthorSummary {
  id: number;
  full_name: string;
  full_name_np: string;
  avatar: string | null;
  /** Published by the site desk — shown with the site's masthead, not a byline. */
  is_superadmin: boolean;
}

export interface Category {
  id: number;
  name: string;
  name_np: string;
  slug: string;
  parent: number | null;
  edition: ApiEdition;
  /** Superadmin-set: a main section in the header menu (and first in the footer). */
  show_in_menu: boolean;
  /** Position in the header menu, ascending. */
  menu_order: number;
}

/** POST/PATCH /categories/ — superadmin only. A blank `slug` is derived from `name`. */
export interface CategoryWritePayload {
  name: string;
  name_np: string;
  slug: string;
  parent: number | null;
  edition: ApiEdition;
  show_in_menu: boolean;
  menu_order: number;
}

/** What GET /categories/ actually returns: top-level categories with nested children. */
export interface CategoryTree {
  id: number;
  name: string;
  name_np: string;
  slug: string;
  edition: ApiEdition;
  show_in_menu: boolean;
  menu_order: number;
  children: Category[];
}

export interface Tag {
  id: number;
  name: string;
  slug: string;
}

export type ScopeLevel = 'ward' | 'district' | 'province' | 'national' | 'international';

/** Mirrors backend news/models.py::NEVER_BREAKING_CATEGORY_SLUGS — categories
 * with their own homepage sidebar section, never breaking news (Django
 * refuses to flag them breaking and keeps them off the breaking bar). */
export const DEDICATED_SECTION_SLUGS = ['opinion', 'blog', 'editorial'];
/** `pending_review`/`rejected` back the ward-reporter -> district-reporter
 * approval flow: a ward reporter submits `draft` -> `pending_review`, then a
 * district reporter moves it to `published` or `rejected`. */
export type NewsStatus = 'draft' | 'pending_review' | 'published' | 'rejected' | 'archived';

/** Review state of a live breaking headline's details. A reporter who needs
 * review can't publish them directly: they wait in `details_body` for the
 * same reviewers as any submission while the headline stays live; approved,
 * they become the `body`. `''` = nothing waiting. */
export type DetailsStatus = '' | 'pending_review' | 'rejected';

/** One more photo in an article besides its cover — the article page spreads
 * them, in `order`, between the body's paragraphs. */
export interface NewsImage {
  id: number;
  image: string;
  caption: string;
  caption_np: string;
  order: number;
}

/** Most photos an article may carry besides its cover — mirrors
 * backend news/serializers.py::MAX_NEWS_IMAGES. */
export const MAX_NEWS_IMAGES = 20;

/** GET /news/ list item — summary only, never the full body. */
export interface NewsListItem {
  id: number;
  title: string;
  title_np: string;
  /** The deck shown directly under the headline (article page and every
   * card). Blank on a breaking headline and on articles written before it existed. */
  subheading: string;
  subheading_np: string;
  slug: string;
  cover_image: string | null;
  category: Category;
  author: AuthorSummary;
  ward: number | null;
  scope_level: ScopeLevel;
  edition: ApiEdition;
  /** Only meaningful to the article's author/reviewers — the public feed
   * only ever returns `published`, but reporter/district-reporter
   * dashboards need this to show draft/pending_review/rejected items too. */
  status: NewsStatus;
  published_at: string | null;
  views: number;
  /** Headed the breaking bar (see `getBreakingNews`); may have no body yet. */
  is_breaking: boolean;
  breaking_at: string | null;
  /** Went live without review as emergency news (in its category, not the breaking bar). */
  is_emergency: boolean;
  /** Picked for the homepage banner (see `getBannerNews`) — any category. */
  is_banner: boolean;
  banner_at: string | null;
  /** Word-boundary-truncated plain-text summary of `body`/`body_np`, computed server-side. */
  excerpt: string;
  excerpt_np: string;
  details_status: DetailsStatus;
}

/** GET /news/{slug}/ — full article. Also what every write (create, update,
 * review) answers with. */
export interface NewsDetail {
  id: number;
  title: string;
  title_np: string;
  /** The deck shown directly under the headline (article page and every
   * card). Blank on a breaking headline and on articles written before it existed. */
  subheading: string;
  subheading_np: string;
  slug: string;
  body: string;
  body_np: string;
  cover_image: string | null;
  category: Category;
  tags: Tag[];
  /** Photos besides the cover, in reading order. */
  images: NewsImage[];
  author: AuthorSummary;
  reporter_profile: ReporterProfile | null;
  ward: number | null;
  scope_level: ScopeLevel;
  edition: ApiEdition;
  status: NewsStatus;
  /** Set once a district reporter reviews a `pending_review` submission. */
  reviewed_by: AuthorSummary | null;
  review_note: string;
  views: number;
  published_at: string | null;
  /** A breaking headline may be published with an empty `body` — its details come later. */
  is_breaking: boolean;
  /** When it went breaking — the breaking bar's order. Set by Django, read-only. */
  breaking_at: string | null;
  /** Went live without review as emergency news (in its category, not the breaking bar). */
  is_emergency: boolean;
  /** Picked for the homepage banner — it still goes through review like any article. */
  is_banner: boolean;
  /** When it joined the banner — the banner's order. Set by Django, read-only. */
  banner_at: string | null;
  created_at: string;
  updated_at: string;
  /** Breaking details waiting on (or rejected in) review — only sent to
   * newsroom accounts, never to readers. */
  details_body?: string;
  details_body_np?: string;
  details_status: DetailsStatus;
}

/** POST/PATCH /news/ — mirrors backend/news/serializers.py::NewsWriteSerializer. */
export interface NewsWritePayload {
  title: string;
  title_np: string;
  subheading?: string;
  subheading_np?: string;
  /** Omit on create and Django generates one from the title. */
  slug?: string;
  body: string;
  body_np: string;
  /** A freshly picked file from the reporter's device — `cover_image` is a
   * Django ImageField, so this must travel as multipart, not JSON (see
   * lib/api-client.ts#toRequestBody). `undefined` means "leave unchanged"
   * on an update; there's no UI to clear an existing cover image. */
  cover_image?: File | null;
  /** New photos, appended after the kept ones; `image_captions[i]` captions `images[i]`. */
  images?: File[];
  image_captions?: string[];
  /** Comma-separated ids of the existing photos to keep, in their new order
   * (captioned by `keep_image_captions`); every other one is deleted. `''`
   * deletes them all, `undefined` leaves them untouched. */
  keep_images?: string;
  keep_image_captions?: string[];
  category: number;
  tags?: number[];
  ward?: number | null;
  scope_level: ScopeLevel;
  status: NewsStatus;
  published_at?: string | null;
  /** A breaking headline: Django lets `body` be empty for it. */
  is_breaking?: boolean;
  /** Emergency news: any reporter may publish it without review. Unlike
   * `is_breaking` it stays off the breaking bar and still needs a `body`. */
  is_emergency?: boolean;
  /** Banner news: heads the homepage banner once published (needs a cover
   * image, and can't also be breaking); `false` takes it back off. */
  is_banner?: boolean;
  /** Only read on create, and only for a superadmin — a reporter's article
   * always goes to their own account's edition, whatever is sent here. */
  edition: ApiEdition;
}

export type ReviewDecision = 'approved' | 'rejected';

export type CommentStatus = 'pending' | 'approved' | 'rejected';

export interface Comment {
  id: number;
  news: number;
  user: AuthorSummary;
  body: string;
  status: CommentStatus;
  created_at: string;
}
