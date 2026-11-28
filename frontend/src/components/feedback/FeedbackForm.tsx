'use client';

import { useActionState } from 'react';
import type { FeedbackFormState } from '@/features/feedback/actions';
import type { Lang } from '@/lib/format';
import { pickBilingual } from '@/lib/format';

const INITIAL_STATE: FeedbackFormState = { status: 'idle', message: null };

const inputClasses =
  'w-full rounded-lg border border-neutral-300 py-3 pl-10 pr-4 text-base text-neutral-900 placeholder:text-neutral-400 transition focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100';

/** `action` is `submitFeedbackAction` bound to the current edition by the
 * page that renders this. */
export function FeedbackForm({
  lang,
  action,
}: {
  lang: Lang;
  action: (prev: FeedbackFormState, formData: FormData) => Promise<FeedbackFormState>;
}) {
  const [state, formAction, pending] = useActionState(action, INITIAL_STATE);
  const t = (en: string, np: string) => pickBilingual(en, np, lang);

  if (state.status === 'success') {
    return (
      <div className="flex flex-col items-center gap-3 py-6 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-400">
          <svg aria-hidden viewBox="0 0 20 20" fill="currentColor" className="h-7 w-7">
            <path
              fillRule="evenodd"
              d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.7-9.7a1 1 0 0 0-1.4-1.4L9 10.17l-1.3-1.3a1 1 0 0 0-1.4 1.42l2 2a1 1 0 0 0 1.4 0l4-4Z"
              clipRule="evenodd"
            />
          </svg>
        </span>
        <p className="text-lg font-bold text-neutral-950 dark:text-white">{t('Thank you!', 'धन्यवाद!')}</p>
        <p className="max-w-sm text-sm text-neutral-500 dark:text-neutral-400">{state.message}</p>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="text-base font-medium text-neutral-700 dark:text-neutral-300">{t('Name', 'नाम')}</span>
          <div className="relative">
            <svg aria-hidden viewBox="0 0 24 24" fill="none" className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-400">
              <circle cx="12" cy="8" r="3.2" stroke="currentColor" strokeWidth="1.6" />
              <path d="M5 20c1.2-3.6 4-5.5 7-5.5s5.8 1.9 7 5.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            <input
              name="name"
              type="text"
              autoComplete="name"
              placeholder={t('Your name (optional)', 'तपाईंको नाम (वैकल्पिक)')}
              className={inputClasses}
            />
          </div>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-base font-medium text-neutral-700 dark:text-neutral-300">{t('Email', 'इमेल')}</span>
          <div className="relative">
            <svg aria-hidden viewBox="0 0 24 24" fill="none" className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-400">
              <rect x="3.5" y="5.5" width="17" height="13" rx="2" stroke="currentColor" strokeWidth="1.6" />
              <path d="m4.5 6.5 7.5 6 7.5-6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <input
              name="email"
              type="email"
              autoComplete="email"
              placeholder={t('you@example.com (optional)', 'you@example.com (वैकल्पिक)')}
              className={inputClasses}
            />
          </div>
        </label>
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="text-base font-medium text-neutral-700 dark:text-neutral-300">
          {t('Your suggestion or feedback', 'तपाईंको सुझाव वा प्रतिक्रिया')}
        </span>
        <textarea
          name="message"
          required
          rows={6}
          placeholder={t('Tell us what could be better…', 'हामीलाई के सुधार्न सकिन्छ भन्नुहोस्…')}
          className="resize-none rounded-lg border border-neutral-300 px-4 py-3 text-base text-neutral-900 placeholder:text-neutral-400 transition focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
        />
      </label>

      {state.status === 'error' && (
        <p className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          {state.message}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="mt-1 flex items-center justify-center gap-2 rounded-lg bg-brand px-4 py-3 text-base font-semibold text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? (
          <svg aria-hidden viewBox="0 0 24 24" fill="none" className="h-4 w-4 animate-spin">
            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" className="opacity-25" />
            <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
          </svg>
        ) : (
          <svg aria-hidden viewBox="0 0 24 24" fill="none" className="h-4 w-4">
            <path d="M4 4.5 20 12 4 19.5 6.5 12 4 4.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          </svg>
        )}
        {pending ? t('Sending…', 'पठाउँदै…') : t('Send feedback', 'प्रतिक्रिया पठाउनुहोस्')}
      </button>
    </form>
  );
}
