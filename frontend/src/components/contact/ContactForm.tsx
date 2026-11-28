'use client';

import { useActionState } from 'react';
import type { EnquiryFormState } from '@/features/feedback/actions';
import type { Lang } from '@/lib/format';
import { pickBilingual } from '@/lib/format';

const INITIAL_STATE: EnquiryFormState = { status: 'idle', message: null };

/** Stored in English (`value`) so the superadmin's inbox reads the same
 * whichever edition the enquiry came from; shown in the reader's language. */
const SUBJECTS = [
  { value: 'General enquiry', np: 'सामान्य जिज्ञासा' },
  { value: 'News tip', np: 'समाचारको जानकारी' },
  { value: 'Advertising', np: 'विज्ञापन' },
  { value: 'Correction', np: 'सुधार' },
  { value: 'Technical issue', np: 'प्राविधिक समस्या' },
  { value: 'Other', np: 'अन्य' },
];

const inputClasses =
  'w-full rounded-lg border border-neutral-300 px-4 py-3 text-base text-neutral-900 placeholder:text-neutral-400 transition focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10 aria-invalid:border-red-400 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100';

/** `action` is `submitEnquiryAction` bound to the current edition by the
 * contact page. */
export function ContactForm({
  lang,
  action,
}: {
  lang: Lang;
  action: (prev: EnquiryFormState, formData: FormData) => Promise<EnquiryFormState>;
}) {
  const [state, formAction, pending] = useActionState(action, INITIAL_STATE);
  const t = (en: string, np: string) => pickBilingual(en, np, lang);
  const errors = state.fieldErrors ?? {};
  const values = state.values;

  if (state.status === 'success') {
    return (
      <div className="flex flex-col items-center gap-3 py-10 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-400">
          <svg aria-hidden viewBox="0 0 20 20" fill="currentColor" className="h-7 w-7">
            <path
              fillRule="evenodd"
              d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.7-9.7a1 1 0 0 0-1.4-1.4L9 10.17l-1.3-1.3a1 1 0 0 0-1.4 1.42l2 2a1 1 0 0 0 1.4 0l4-4Z"
              clipRule="evenodd"
            />
          </svg>
        </span>
        <p className="text-lg font-bold text-neutral-950 dark:text-white">{t('Message sent!', 'सन्देश पठाइयो!')}</p>
        <p className="max-w-sm text-sm text-neutral-800 dark:text-neutral-200">{state.message}</p>
      </div>
    );
  }

  const field = (name: keyof typeof errors) =>
    errors[name] ? { 'aria-invalid': true, 'aria-describedby': `contact-${name}-error` } : {};
  const fieldError = (name: string) =>
    errors[name] && (
      <span id={`contact-${name}-error`} className="text-sm text-red-600 dark:text-red-400">
        {errors[name]}
      </span>
    );
  const label = (text: string, required = true) => (
    <span className="text-sm font-semibold text-neutral-700 dark:text-neutral-300">
      {text}
      {required ? <span className="text-brand"> *</span> : <span className="font-normal text-neutral-400"> ({t('optional', 'वैकल्पिक')})</span>}
    </span>
  );

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          {label(t('Full name', 'पूरा नाम'))}
          <input name="name" type="text" required maxLength={150} autoComplete="name" defaultValue={values?.name} placeholder={t('Your name', 'तपाईंको नाम')} className={inputClasses} {...field('name')} />
          {fieldError('name')}
        </label>

        <label className="flex flex-col gap-1.5">
          {label(t('Email', 'इमेल'))}
          <input name="email" type="email" required autoComplete="email" defaultValue={values?.email} placeholder="you@example.com" className={inputClasses} {...field('email')} />
          {fieldError('email')}
        </label>

        <label className="flex flex-col gap-1.5">
          {label(t('Phone', 'फोन'), false)}
          <input name="phone" type="tel" maxLength={30} autoComplete="tel" defaultValue={values?.phone} placeholder="XXXXXXXXXX" className={inputClasses} {...field('phone')} />
          {fieldError('phone')}
        </label>

        <label className="flex flex-col gap-1.5">
          {label(t('Subject', 'विषय'))}
          <select name="subject" required defaultValue={values?.subject ?? SUBJECTS[0].value} className={inputClasses} {...field('subject')}>
            {SUBJECTS.map((subject) => (
              <option key={subject.value} value={subject.value}>
                {t(subject.value, subject.np)}
              </option>
            ))}
          </select>
          {fieldError('subject')}
        </label>
      </div>

      <label className="flex flex-col gap-1.5">
        {label(t('Message', 'सन्देश'))}
        <textarea
          name="message"
          required
          rows={6}
          defaultValue={values?.message}
          placeholder={t('How can we help?', 'हामी कसरी सहयोग गर्न सक्छौं?')}
          className={`${inputClasses} resize-y`}
          {...field('message')}
        />
        {fieldError('message')}
      </label>

      {state.status === 'error' && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          {state.message}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="flex items-center justify-center gap-2 rounded-lg bg-brand px-4 py-3 text-base font-semibold text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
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
        {pending ? t('Sending…', 'पठाउँदै…') : t('Send message', 'सन्देश पठाउनुहोस्')}
      </button>
    </form>
  );
}
