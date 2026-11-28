'use client';

import { useActionState } from 'react';
import type { AuthFormState } from '@/features/accounts/actions';
import type { Lang } from '@/lib/format';
import { pickBilingual } from '@/lib/format';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { SocialAuthButtons, type GoogleAuthProps } from './SocialAuthButtons';

const INITIAL_STATE: AuthFormState = { error: null };

type RegisterAction = (prev: AuthFormState, formData: FormData) => Promise<AuthFormState>;

/** `action` is `registerAction` bound to the current edition by
 * `[edition]/register/page.tsx` — see CLAUDE.md §5's leading-argument
 * `.bind()` convention. */
export function RegisterForm({ lang, action, google }: { lang: Lang; action: RegisterAction; google?: GoogleAuthProps }) {
  const [state, formAction, pending] = useActionState(action, INITIAL_STATE);
  const t = (en: string, np: string) => pickBilingual(en, np, lang);

  return (
    <div className="flex flex-col gap-6">
      <form action={formAction} className="flex flex-col gap-5">
        <label className="flex flex-col gap-2">
          <span className="text-base font-medium text-neutral-700">{t('Full name', 'पूरा नाम')}</span>
          <input
            name="full_name"
            type="text"
            required
            autoComplete="name"
            placeholder={t('Your name', 'तपाईंको नाम')}
            className="rounded-lg border border-neutral-300 px-4 py-3 text-base text-neutral-900 placeholder:text-neutral-400 transition focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10"
          />
        </label>

        <label className="flex flex-col gap-2">
          <span className="text-base font-medium text-neutral-700">{t('Email', 'इमेल')}</span>
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            className="rounded-lg border border-neutral-300 px-4 py-3 text-base text-neutral-900 placeholder:text-neutral-400 transition focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10"
          />
        </label>

        <label className="flex flex-col gap-2">
          <span className="text-base font-medium text-neutral-700">{t('Password', 'पासवर्ड')}</span>
          <PasswordInput
            name="password"
            required
            autoComplete="new-password"
            placeholder={t('At least 8 characters', 'कम्तीमा ८ अक्षर')}
            toggleLabel={t('Show password', 'पासवर्ड देखाउनुहोस्')}
            className="w-full rounded-lg border border-neutral-300 py-3 pl-4 pr-12 text-base text-neutral-900 placeholder:text-neutral-400 transition focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10"
          />
        </label>

        {state.error && (
          <p className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <svg aria-hidden viewBox="0 0 20 20" fill="currentColor" className="mt-0.5 h-4 w-4 shrink-0">
              <path
                fillRule="evenodd"
                d="M8.257 3.099c.765-1.36 2.72-1.36 3.486 0l6.28 11.18c.75 1.334-.213 2.98-1.742 2.98H3.72c-1.53 0-2.492-1.646-1.743-2.98l6.28-11.18ZM11 13a1 1 0 1 1-2 0 1 1 0 0 1 2 0Zm-.25-6.5a.75.75 0 0 0-1.5 0v3.5a.75.75 0 0 0 1.5 0v-3.5Z"
                clipRule="evenodd"
              />
            </svg>
            {state.error}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="mt-1 flex items-center justify-center gap-2 rounded-lg bg-brand px-4 py-3 text-base font-semibold text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending && (
            <svg aria-hidden viewBox="0 0 24 24" fill="none" className="h-4 w-4 animate-spin">
              <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" className="opacity-25" />
              <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </svg>
          )}
          {pending ? t('Creating account…', 'खाता बनाउँदै…') : t('Create account', 'खाता बनाउनुहोस्')}
        </button>
      </form>

      {google && (
        <>
          <div className="flex items-center gap-3 text-sm font-medium text-neutral-400">
            <span className="h-px flex-1 bg-neutral-200" />
            {t('OR', 'वा')}
            <span className="h-px flex-1 bg-neutral-200" />
          </div>

          <SocialAuthButtons lang={lang} google={google} />
        </>
      )}
    </div>
  );
}
