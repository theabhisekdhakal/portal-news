'use client';

import { useActionState } from 'react';
import type { AuthFormState } from '@/features/accounts/actions';
import type { Lang } from '@/lib/format';
import { pickBilingual } from '@/lib/format';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { SocialAuthButtons, type GoogleAuthProps } from './SocialAuthButtons';

const INITIAL_STATE: AuthFormState = { error: null };

const INPUT_BASE =
  'w-full rounded-lg border border-neutral-300 bg-white py-3 pl-11 text-base text-neutral-900 placeholder:text-neutral-400 transition focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10 dark:border-neutral-700 dark:bg-neutral-950 dark:text-white dark:placeholder:text-neutral-500 dark:focus:ring-brand/20';
const INPUT_CLASS = `${INPUT_BASE} pr-4`;
// Room on the right for PasswordInput's Show/Hide toggle.
const PASSWORD_INPUT_CLASS = `${INPUT_BASE} pr-12`;

type LoginAction = (prev: AuthFormState, formData: FormData) => Promise<AuthFormState>;

/** `action` is `loginAction` bound to a session scope (edition, or `'admin'`
 * for the superadmin login page) by the Server Component that renders this —
 * see CLAUDE.md §5's leading-argument `.bind()` convention. */
export function LoginForm({ lang, action, google }: { lang: Lang; action: LoginAction; google?: GoogleAuthProps }) {
  const [state, formAction, pending] = useActionState(action, INITIAL_STATE);
  const t = (en: string, np: string) => pickBilingual(en, np, lang);

  return (
    <div className="flex flex-col gap-6">
      <form action={formAction} className="flex flex-col gap-5">
        <label className="flex flex-col gap-2">
          <span className="text-sm font-semibold text-neutral-700 dark:text-neutral-300">{t('Email', 'इमेल')}</span>
          <div className="relative">
            <svg
              aria-hidden
              viewBox="0 0 20 20"
              fill="currentColor"
              className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-400"
            >
              <path d="M3 4a2 2 0 0 0-2 2v.4l9 5.4 9-5.4V6a2 2 0 0 0-2-2H3Z" />
              <path d="M18 8.6 10.5 13a1 1 0 0 1-1 0L2 8.6V14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8.6Z" />
            </svg>
            <input
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              className={INPUT_CLASS}
            />
          </div>
        </label>

        <label className="flex flex-col gap-2">
          <span className="text-sm font-semibold text-neutral-700 dark:text-neutral-300">{t('Password', 'पासवर्ड')}</span>
          <div className="relative">
            <svg
              aria-hidden
              viewBox="0 0 20 20"
              fill="currentColor"
              className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-400"
            >
              <path
                fillRule="evenodd"
                d="M10 1a4 4 0 0 0-4 4v2H5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-1V5a4 4 0 0 0-4-4Zm2 6V5a2 2 0 1 0-4 0v2h4Z"
                clipRule="evenodd"
              />
            </svg>
            <PasswordInput
              name="password"
              required
              autoComplete="current-password"
              placeholder="••••••••"
              toggleLabel={t('Show password', 'पासवर्ड देखाउनुहोस्')}
              className={PASSWORD_INPUT_CLASS}
            />
          </div>
        </label>

        {state.error && (
          <p className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-400">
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
          className="mt-1 flex items-center justify-center gap-2 rounded-lg bg-gradient-to-b from-brand to-brand-dark px-4 py-3 text-base font-semibold text-white shadow-sm ring-1 ring-inset ring-white/10 transition hover:shadow-md hover:brightness-110 active:scale-[0.98] active:brightness-95 disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100"
        >
          {pending && (
            <svg aria-hidden viewBox="0 0 24 24" fill="none" className="h-4 w-4 animate-spin">
              <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" className="opacity-25" />
              <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </svg>
          )}
          {pending ? t('Logging in…', 'लग इन हुँदै…') : t('Log in', 'लग इन')}
        </button>
      </form>

      {google && (
        <>
          <div className="flex items-center gap-3 text-xs font-semibold uppercase tracking-wide text-neutral-400 dark:text-neutral-600">
            <span className="h-px flex-1 bg-neutral-200 dark:bg-neutral-800" />
            {t('OR', 'वा')}
            <span className="h-px flex-1 bg-neutral-200 dark:bg-neutral-800" />
          </div>

          <SocialAuthButtons lang={lang} google={google} />
        </>
      )}
    </div>
  );
}
