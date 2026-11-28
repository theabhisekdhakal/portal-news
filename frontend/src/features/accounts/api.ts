import { apiFetch, toRequestBody } from '@/lib/api-client';
import { toApiEdition, type Edition } from '@/lib/edition';
import type { Paginated } from '@/types/api';
import type { AdminReporterCreatePayload, AdminUserUpdatePayload, AuthTokens, MeUpdatePayload, RegisterPayload, RegisterResponse, TeamMember, User } from './types';

export function register(payload: RegisterPayload) {
  return apiFetch<RegisterResponse>('auth/register/', {
    method: 'POST',
    body: payload,
    cache: 'no-store',
  });
}

/** EditionTokenObtainPairView — DRF simplejwt, still wrapped by the success/error
 * envelope. Validates by (email, edition), never a bare email lookup — see
 * backend/accounts/serializers.py::EditionTokenObtainPairSerializer for why. */
export function login(email: string, password: string, edition: Edition) {
  return apiFetch<AuthTokens>('auth/login/', {
    method: 'POST',
    body: { email, password, edition: toApiEdition(edition) },
    cache: 'no-store',
  });
}

/** GoogleLoginView — `credential` is the Google ID token from Google Identity
 * Services. Django verifies it, then finds/links/creates the account in this
 * edition and answers exactly like `auth/login/`. */
export function googleLogin(credential: string, edition: Edition) {
  return apiFetch<AuthTokens>('auth/google/', {
    method: 'POST',
    body: { credential, edition: toApiEdition(edition) },
    cache: 'no-store',
  });
}

/** SuperadminTokenObtainPairView — no edition, superadmin manages both. */
export function adminLogin(email: string, password: string) {
  return apiFetch<AuthTokens>('auth/admin/login/', {
    method: 'POST',
    body: { email, password },
    cache: 'no-store',
  });
}

/** Refresh tokens rotate (backend `SIMPLE_JWT.ROTATE_REFRESH_TOKENS` +
 * `BLACKLIST_AFTER_ROTATION`): the response carries a *new* refresh token and
 * the one sent here stops working, so the caller must store both. */
export function refreshTokens(refresh: string) {
  return apiFetch<AuthTokens>('auth/refresh/', {
    method: 'POST',
    body: { refresh },
    cache: 'no-store',
  });
}

export function logout(refresh: string, accessToken: string) {
  return apiFetch<{ detail: string }>('auth/logout/', {
    method: 'POST',
    body: { refresh },
    accessToken,
    cache: 'no-store',
  });
}

export function getMe(accessToken: string) {
  return apiFetch<User>('me/', { accessToken, cache: 'no-store' });
}

export function updateMe(payload: MeUpdatePayload, accessToken: string) {
  return apiFetch<User>('me/', {
    method: 'PATCH',
    body: payload,
    accessToken,
    cache: 'no-store',
  });
}

/** GET /accounts/users/ — superadmin user directory, every account in both editions. */
export function listUsers(accessToken: string) {
  return apiFetch<Paginated<User>>('accounts/users/', {
    searchParams: { page_size: 100 },
    accessToken,
    cache: 'no-store',
  });
}

/** POST /accounts/users/ — superadmin-only. The only way a ward or district
 * reporter account is created; public registration always makes a reader. */
export function createReporter(payload: AdminReporterCreatePayload, accessToken: string) {
  return apiFetch<User>('accounts/users/', {
    method: 'POST',
    body: toRequestBody(payload),
    accessToken,
    cache: 'no-store',
  });
}

/** PATCH /accounts/users/{id}/ — superadmin-only role / active-state /
 * reporter-level change. Django refuses a superadmin changing their own role
 * or deactivating themselves. */
export function updateUser(id: number, payload: AdminUserUpdatePayload, accessToken: string) {
  return apiFetch<User>(`accounts/users/${id}/`, {
    method: 'PATCH',
    body: payload,
    accessToken,
    cache: 'no-store',
  });
}

/** DELETE /accounts/users/{id}/ — superadmin-only. Django refuses deleting
 * yourself, or anyone who has written articles (they'd be deleted with them). */
export function deleteUser(id: number, accessToken: string) {
  return apiFetch<void>(`accounts/users/${id}/`, {
    method: 'DELETE',
    accessToken,
    cache: 'no-store',
  });
}

/** GET /team/ — the edition's active reporters for the public "Our team"
 * page, most senior level first (national, international, district, ward).
 * Unpaginated. */
export function getTeam(edition: Edition) {
  return apiFetch<TeamMember[]>('team/', {
    searchParams: { edition: toApiEdition(edition) },
    next: { revalidate: 300 },
  });
}

/** GET /team/{id}/ — one reporter's public profile; 404s for an id outside
 * the edition, an inactive account or a non-reporter. */
export function getTeamMember(id: number, edition: Edition) {
  return apiFetch<TeamMember>(`team/${id}/`, {
    searchParams: { edition: toApiEdition(edition) },
    next: { revalidate: 300 },
  });
}
