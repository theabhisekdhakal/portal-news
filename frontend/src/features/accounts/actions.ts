'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { ApiError, apiErrorMessage, apiFieldErrors } from '@/lib/api-client';
import { ACCESS_MAX_AGE, accessCookie, REFRESH_MAX_AGE, refreshCookie, SESSION_COOKIE_OPTIONS, WARD_COOKIE } from '@/lib/config';
import { editionHref, isEdition, langForEdition, toApiEdition, type Edition, type SessionScope } from '@/lib/edition';
import { getSession } from '@/lib/session';
import { pickBilingual, REPORTER_LEVEL_LABELS } from '@/lib/format';
import { flashToast } from '@/lib/toast';
import { adminLogin, createReporter, deleteUser, getMe, googleLogin, login, logout as logoutRequest, register, updateMe, updateUser } from './api';
import type { ReporterLevel, RoleName } from './types';

export interface AuthFormState {
  error: string | null;
}

async function persistSession(scope: SessionScope, access: string, refresh: string) {
  const store = await cookies();
  store.set(accessCookie(scope), access, { ...SESSION_COOKIE_OPTIONS, maxAge: ACCESS_MAX_AGE });
  store.set(refreshCookie(scope), refresh, { ...SESSION_COOKIE_OPTIONS, maxAge: REFRESH_MAX_AGE });

  if (scope === 'admin') return; // superadmin has no ward preference

  const user = await getMe(access);
  if (user.ward) {
    store.set(WARD_COOKIE, String(user.ward), { sameSite: 'lax', path: '/', maxAge: REFRESH_MAX_AGE });
  }
}

/** Django lets the edition-less superadmin log in from either edition's login
 * (backend EditionTokenObtainPairSerializer falls back to it). A superadmin who
 * does that is stored under the `admin` cookie pair, the same as `/admin/login`,
 * and sent straight to `/dashboard/superadmin` instead of the reader homepage.
 * Returns the scope the session was actually stored under. */
async function persistEditionLogin(edition: Edition, access: string, refresh: string): Promise<SessionScope> {
  const user = await getMe(access);
  const scope: SessionScope = user.role?.name === 'superadmin' ? 'admin' : edition;
  await persistSession(scope, access, refresh);
  return scope;
}

function loginSuccessToast(scope: SessionScope) {
  return flashToast(scope === 'admin' ? 'Login successful — welcome to the admin dashboard.' : 'Login successful — welcome back!');
}

function loginRedirectPath(scope: SessionScope) {
  return scope === 'admin' ? '/dashboard/superadmin' : `/${scope}`;
}

/** `scope` is bound in the Server Component (e.g. `loginAction.bind(null, edition)`
 * in `[edition]/login/page.tsx`, or `.bind(null, 'admin')` in `/admin/login/page.tsx`)
 * before the action is passed down to the client `LoginForm` — see CLAUDE.md §5's
 * leading-argument `.bind()` convention. Each scope gets its own cookie pair
 * (CLAUDE.md pasted-content Phase 3), so logging into one never logs you into
 * another. */
export async function loginAction(scope: SessionScope, _prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = String(formData.get('email') ?? '');
  const password = String(formData.get('password') ?? '');

  let landing: SessionScope = scope;
  try {
    if (scope === 'admin') {
      const tokens = await adminLogin(email, password);
      await persistSession('admin', tokens.access, tokens.refresh);
    } else {
      const tokens = await login(email, password, scope);
      landing = await persistEditionLogin(scope, tokens.access, tokens.refresh);
    }
    await loginSuccessToast(landing);
  } catch (error) {
    if (error instanceof ApiError) {
      // Django's own message says which it is — wrong credentials for this
      // edition, or a deactivated account.
      return {
        error: apiErrorMessage(
          error,
          scope === 'admin'
            ? 'Invalid superadmin email or password.'
            : `No ${scope === 'np' ? 'Nepali' : 'English'} edition account found for this email and password.`,
        ),
      };
    }
    throw error;
  }

  redirect(loginRedirectPath(landing));
}

/** "Continue with Google" on both the login and register pages — Django logs
 * in, links or creates the edition's account from the Google ID token, so
 * there's one action for both. `edition` is bound in the page; `credential`
 * comes from Google Identity Services in GoogleSignInButton. Sets the same
 * cookies and redirects the same way as `loginAction`. Never log `credential`. */
export async function googleLoginAction(edition: Edition, _prev: AuthFormState, credential: string): Promise<AuthFormState> {
  const fallback = pickBilingual('Google sign-in failed. Please try again.', 'Google साइन-इन असफल भयो। कृपया फेरि प्रयास गर्नुहोस्।', langForEdition(edition));
  if (typeof credential !== 'string' || !credential) return { error: fallback };

  let landing: SessionScope = edition;
  try {
    const tokens = await googleLogin(credential, edition);
    landing = await persistEditionLogin(edition, tokens.access, tokens.refresh);
    await loginSuccessToast(landing);
  } catch (error) {
    // e.g. 503 "Google login is not enabled on this server." / 400 "Invalid or
    // expired Google sign-in token." — Django's message, minus the field name.
    if (error instanceof ApiError) return { error: apiFieldErrors(error).credential ?? apiErrorMessage(error, fallback) };
    throw error;
  }

  redirect(loginRedirectPath(landing));
}

/** Registration only ever creates a reader account for one edition — there is
 * no public superadmin sign-up (CLAUDE.md pasted-content Phase 1/3). */
export async function registerAction(edition: Edition, _prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = String(formData.get('email') ?? '');
  const password = String(formData.get('password') ?? '');
  const full_name = String(formData.get('full_name') ?? '');

  try {
    const result = await register({ email, password, full_name, edition: toApiEdition(edition) });
    await persistSession(edition, result.access, result.refresh);
    await flashToast('Account created — you are now logged in.');
  } catch (error) {
    // e.g. "password: This password is too common." / "email: An account with
    // this email already exists in this edition."
    if (error instanceof ApiError) return { error: apiErrorMessage(error, 'Could not register — check your details and try again.') };
    throw error;
  }

  redirect(editionHref(edition, '/'));
}

export async function logoutAction(scope: SessionScope): Promise<void> {
  const session = await getSession(scope);
  const store = await cookies();
  const refresh = store.get(refreshCookie(scope))?.value;

  if (session.accessToken && refresh) {
    try {
      await logoutRequest(refresh, session.accessToken);
    } catch {
      // Best-effort server-side blacklist — cookies are cleared either way.
    }
  }

  store.delete(accessCookie(scope));
  store.delete(refreshCookie(scope));
  if (scope !== 'admin') store.delete(WARD_COOKIE);
  redirect(scope === 'admin' ? '/admin/login' : editionHref(scope, '/'));
}

/** Superadmin user management (PATCH /accounts/users/{id}/). `id` is bound by
 * UserRow before this is passed to the per-row `<form>`; the chosen role and
 * reporter level come from that form's `<select>`s at submit time, same as
 * any other unbound `formData` Server Action (CLAUDE.md §5). */
export async function updateUserRoleAction(id: number, formData: FormData): Promise<void> {
  const session = await getSession('admin');
  if (!session.accessToken) return;

  const role = String(formData.get('role') ?? '') as RoleName;
  if (!role) return;
  const reporter_level = (String(formData.get('reporter_level') ?? '') || undefined) as ReporterLevel | undefined;

  await updateUser(id, { role, reporter_level: role === 'reporter' ? reporter_level : undefined }, session.accessToken);
  revalidatePath('/dashboard/superadmin', 'layout');
}

export async function setUserActiveAction(id: number, isActive: boolean): Promise<void> {
  const session = await getSession('admin');
  if (!session.accessToken) return;

  await updateUser(id, { is_active: isActive }, session.accessToken);
  revalidatePath('/dashboard/superadmin', 'layout');
}

/** Superadmin writes a reporter's "Our team" description (PATCH
 * /accounts/users/{id}/ with `bio`). `id` is bound by UserRow. */
export async function updateUserBioAction(id: number, formData: FormData): Promise<void> {
  const session = await getSession('admin');
  if (!session.accessToken) return;

  try {
    await updateUser(id, { bio: String(formData.get('bio') ?? '') }, session.accessToken);
    await flashToast('Description saved.');
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    await flashToast(apiErrorMessage(error, 'Could not save the description.'), 'error');
  }
  revalidatePath('/dashboard/superadmin', 'layout');
  revalidatePath('/[edition]/team', 'layout');
}

/** A reporter writes their own "Our team" description (PATCH /me/ with
 * `bio`). `edition` is bound by the /me page. */
export async function updateMyBioAction(edition: Edition, formData: FormData): Promise<void> {
  const session = await getSession(edition);
  if (!session.accessToken) redirect(editionHref(edition, '/login'));
  const lang = langForEdition(edition);

  try {
    await updateMe({ bio: String(formData.get('bio') ?? '') }, session.accessToken);
    await flashToast(pickBilingual('Your description is saved.', 'तपाईंको परिचय सुरक्षित भयो।', lang));
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    await flashToast(apiErrorMessage(error, pickBilingual('Could not save your description.', 'परिचय सुरक्षित गर्न सकिएन।', lang)), 'error');
  }
  revalidatePath('/[edition]/me', 'page');
  revalidatePath('/[edition]/team', 'layout');
}

/** Bound to the user's id and email by UserRow. Django's refusal (own
 * account, or an author whose articles would go with them) comes back as a
 * toast rather than a thrown error page. */
export async function deleteUserAction(id: number, email: string): Promise<void> {
  const session = await getSession('admin');
  if (!session.accessToken) return;

  try {
    await deleteUser(id, session.accessToken);
    await flashToast(`Deleted ${email}.`);
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    await flashToast(apiErrorMessage(error, `Could not delete ${email}.`), 'error');
  }
  revalidatePath('/dashboard/superadmin', 'layout');
}

export interface CreateReporterFormState {
  error: string | null;
  /** Bumped on every successful create; the form keys on it to reset completely. */
  created?: number;
}

/** Superadmin creates a ward, district, national or international reporter's login (POST /accounts/users/).
 * The superadmin then hands the email + password to the reporter, who logs in
 * at /{edition}/login. */
export async function createReporterAction(
  _prev: CreateReporterFormState,
  formData: FormData,
): Promise<CreateReporterFormState> {
  const session = await getSession('admin');
  if (!session.accessToken) return { error: 'You must be logged in.', created: _prev.created };

  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  const full_name = String(formData.get('full_name') ?? '').trim();
  const edition = String(formData.get('edition') ?? '');
  const reporter_level = String(formData.get('reporter_level') ?? 'ward') as ReporterLevel;
  const designation = String(formData.get('designation') ?? '').trim();
  const phone = String(formData.get('phone') ?? '').trim();
  const ward = Number(formData.get('ward')) || undefined;
  const photoFile = formData.get('photo');
  const photo = photoFile instanceof File && photoFile.size > 0 ? photoFile : null;

  if (!email || !password || !full_name || !isEdition(edition)) {
    return { error: 'Name, email, password and edition are required.', created: _prev.created };
  }
  if (!photo) return { error: 'A photo of the reporter is required.', created: _prev.created };

  try {
    await createReporter(
      {
        email,
        password,
        full_name,
        edition: toApiEdition(edition),
        reporter_level,
        designation: designation || undefined,
        phone: phone || undefined,
        ward,
        photo,
      },
      session.accessToken,
    );
    await flashToast(`${REPORTER_LEVEL_LABELS[reporter_level] ?? 'Ward'} reporter account created for ${email}.`);
  } catch (error) {
    if (error instanceof ApiError) return { error: apiErrorMessage(error, 'Could not create the reporter account.'), created: _prev.created };
    throw error;
  }

  revalidatePath('/dashboard/superadmin', 'layout');
  return { error: null, created: (_prev.created ?? 0) + 1 };
}
