'use client';

import type { AuthFormState } from '@/features/accounts/actions';
import type { Lang } from '@/lib/format';
import { GoogleSignInButton } from './GoogleSignInButton';

export interface GoogleAuthProps {
  /** NEXT_PUBLIC_GOOGLE_CLIENT_ID, read on the server — see lib/config.ts `googleClientId`. */
  clientId: string;
  /** `googleLoginAction` bound to the page's edition. */
  action: (prev: AuthFormState, credential: string) => Promise<AuthFormState>;
}

/**
 * Google (backend `auth/google/`) is the only social sign-in. The forms render
 * this — and the "OR" divider above it — only when the page passes `google`,
 * i.e. a client ID is configured, and never on the edition-less superadmin login.
 */
export function SocialAuthButtons({ lang, google }: { lang: Lang; google: GoogleAuthProps }) {
  return <GoogleSignInButton clientId={google.clientId} action={google.action} lang={lang} />;
}
