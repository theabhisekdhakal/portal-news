// Mirrors backend/accounts/serializers.py

import type { ApiEdition } from '@/lib/edition';

export type RoleName = 'superadmin' | 'reporter' | 'reader';

export interface Role {
  id: number;
  name: RoleName;
}

/** `level` distinguishes a ward reporter (writes articles, submits for
 * review) from a district reporter (approves/rejects ward reporters'
 * submissions within their district), a national reporter (the same,
 * across their whole edition) and an international reporter (writes and
 * submits only; the superadmin reviews their work) — see features/news §"review". */
export type ReporterLevel = 'ward' | 'district' | 'national' | 'international';

/** Mirrors backend ReporterProfile.REVIEWER_LEVELS — the levels that get the
 * review queue (Django still enforces it; this only decides what UI to show). */
export function isReviewerLevel(level: ReporterLevel | undefined): boolean {
  return level === 'district' || level === 'national';
}

/** Mirrors backend news/serializers.py::_can_publish — only a superadmin
 * publishes directly. A ward reporter's articles are reviewed by their
 * district reporter (or the superadmin), a district, national or
 * international reporter's by the superadmin alone. Any reporter can still
 * publish an emergency story or a breaking headline without review. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- kept so callers needn't change if a level regains it
export function canPublishDirectly(role: string, level: ReporterLevel | undefined): boolean {
  return role === 'superadmin';
}

export interface ReporterProfile {
  bio: string;
  designation: string;
  photo: string | null;
  social_links: Record<string, string>;
  level: ReporterLevel;
}

export interface User {
  id: number;
  email: string;
  username: string;
  full_name: string;
  full_name_np: string;
  phone: string;
  avatar: string | null;
  role: Role;
  ward: number | null;
  /** Null only for superadmin accounts, which manage both editions. */
  edition: ApiEdition | null;
  is_active: boolean;
  date_joined: string;
  reporter_profile: ReporterProfile | null;
}

export interface AuthTokens {
  access: string;
  refresh: string;
}

export interface RegisterPayload {
  email: string;
  password: string;
  full_name: string;
  full_name_np?: string;
  edition: ApiEdition;
  phone?: string;
  ward?: number;
  username?: string;
}

export interface RegisterResponse {
  user: User;
  access: string;
  refresh: string;
}

export interface MeUpdatePayload {
  full_name?: string;
  full_name_np?: string;
  phone?: string;
  ward?: number | null;
  /** Reporters only: their "Our team" description (ReporterProfile.bio). */
  bio?: string;
}

/** POST /accounts/users/ — superadmin-only; mirrors AdminReporterCreateSerializer. */
export interface AdminReporterCreatePayload {
  email: string;
  password: string;
  full_name: string;
  edition: ApiEdition;
  reporter_level: ReporterLevel;
  designation?: string;
  phone?: string;
  ward?: number;
  /** Required — becomes the reporter's public profile photo. */
  photo: File;
}

/** PATCH /accounts/users/{id}/ — mirrors AdminUserUpdateSerializer. */
export interface AdminUserUpdatePayload {
  role?: RoleName;
  is_active?: boolean;
  /** Only applies to a reporter. */
  reporter_level?: ReporterLevel;
  /** Only applies to a reporter: their "Our team" description. */
  bio?: string;
}

/** The picture to show for an account: the avatar they set themselves, else
 * the reporter photo the superadmin uploaded when creating them. */
export function userPhoto(user: Pick<User, 'avatar' | 'reporter_profile'>): string | null {
  return user.avatar ?? user.reporter_profile?.photo ?? null;
}

/** Mirrors backend accounts/serializers.py::BIO_MAX_LENGTH — the longest
 * "Our team" description Django accepts. */
export const BIO_MAX_LENGTH = 1000;

/** TeamMemberSerializer — one reporter on the public "Our team" page
 * (`GET /team/`). Only byline-level fields; no email, phone or account state. */
export interface TeamMember {
  id: number;
  full_name: string;
  full_name_np: string;
  photo: string | null;
  designation: string;
  /** Empty for the superadmin standing in as Editor-in-Chief (no profile). */
  level: ReporterLevel | '';
  bio: string;
  social_links: Record<string, string>;
  /** Top of the org chart: a reporter titled Editor-in-Chief, else the
   * superadmin standing in for one. */
  is_editor_in_chief: boolean;
}
