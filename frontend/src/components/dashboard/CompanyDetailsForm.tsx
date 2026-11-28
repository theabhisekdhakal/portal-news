'use client';

import Image from 'next/image';
import { useActionState } from 'react';
import { updateCompanyDetailsAction, type CompanyDetailsFormState } from '@/features/feedback/actions';
import type { CompanyDetails, CompanyDetailsText } from '@/features/feedback/types';

const INITIAL_STATE: CompanyDetailsFormState = { status: 'idle', message: null };

const INPUT = 'rounded-md border border-neutral-300 p-2 dark:border-neutral-700 dark:bg-neutral-900';

interface Field {
  name: keyof CompanyDetailsText;
  label: string;
  type?: string;
  required?: boolean;
  maxLength?: number;
  multiline?: boolean;
}

const SECTIONS: { title: string; hint: string; fields: Field[] }[] = [
  {
    title: 'Site name',
    hint: 'Shown in the header, footer, page titles and on articles credited to the desk.',
    fields: [
      { name: 'name', label: 'Site name', required: true, maxLength: 150 },
      { name: 'name_np', label: 'Site name (Nepali)', maxLength: 150 },
    ],
  },
  {
    title: 'Footer',
    hint: 'The tagline under the footer logo, the contact email and the social links. A blank link hides its icon.',
    fields: [
      { name: 'tagline', label: 'Tagline', maxLength: 300, multiline: true },
      { name: 'tagline_np', label: 'Tagline (Nepali)', maxLength: 300, multiline: true },
      { name: 'email', label: 'Email', type: 'email' },
      { name: 'facebook_url', label: 'Facebook link', type: 'url' },
      { name: 'instagram_url', label: 'Instagram link', type: 'url' },
      { name: 'twitter_url', label: 'X (Twitter) link', type: 'url' },
    ],
  },
  {
    title: 'Contact page',
    hint: 'Shown on both editions’ Contact us pages. A blank field is hidden.',
    fields: [
      { name: 'phone', label: 'Phone number', type: 'tel', maxLength: 30 },
      { name: 'address', label: 'Address', maxLength: 255 },
      { name: 'address_np', label: 'Address (Nepali)', maxLength: 255 },
      { name: 'location', label: 'Location', maxLength: 150 },
      { name: 'location_np', label: 'Location (Nepali)', maxLength: 150 },
    ],
  },
];

const LOGOS: { name: 'logo' | 'logo_dark'; label: string; hint: string; previewBg: string }[] = [
  { name: 'logo', label: 'Logo', hint: 'Header in light mode.', previewBg: 'bg-white' },
  { name: 'logo_dark', label: 'Logo for dark backgrounds', hint: 'Footer and dark mode. Empty = the logo above.', previewBg: 'bg-neutral-950' },
];

export function CompanyDetailsForm({ details }: { details: CompanyDetails }) {
  const [state, formAction, pending] = useActionState(updateCompanyDetailsAction, INITIAL_STATE);
  const values = state.values ?? details;

  return (
    <form action={formAction} className="space-y-4">
      <fieldset className="rounded-lg border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
        <legend className="px-1 text-sm font-semibold text-neutral-900 dark:text-white">Logo</legend>
        <p className="mb-3 text-xs text-neutral-500">PNG, JPG, WebP or SVG, ideally a wide image about 600×140. Leave empty to keep the current logo.</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {LOGOS.map((logo) => {
            const current = details[logo.name];
            return (
              <div key={logo.name} className="flex flex-col gap-2 text-sm text-neutral-700 dark:text-neutral-300">
                <span>{logo.label} <span className="text-xs text-neutral-500">— {logo.hint}</span></span>
                <div className={`flex h-16 items-center rounded-md border border-neutral-200 px-3 dark:border-neutral-700 ${logo.previewBg}`}>
                  {current ? (
                    <Image src={current} alt="" width={600} height={140} className="h-10 w-auto max-w-full object-contain" />
                  ) : (
                    <span className="text-xs text-neutral-500">Using the bundled logo</span>
                  )}
                </div>
                <input name={logo.name} type="file" accept="image/*" className="text-xs" />
                {current && (
                  <label className="flex items-center gap-2 text-xs">
                    <input type="checkbox" name={`${logo.name}_clear`} /> Remove (use the bundled logo)
                  </label>
                )}
                {state.fieldErrors?.[logo.name] && <span className="text-xs text-red-600">{state.fieldErrors[logo.name]}</span>}
              </div>
            );
          })}
        </div>
      </fieldset>

      {SECTIONS.map((section) => (
        <fieldset key={section.title} className="rounded-lg border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
          <legend className="px-1 text-sm font-semibold text-neutral-900 dark:text-white">{section.title}</legend>
          <p className="mb-3 text-xs text-neutral-500">{section.hint}</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {section.fields.map((field) => (
              <label key={field.name} className="flex flex-col gap-1 text-sm text-neutral-700 dark:text-neutral-300">
                {field.label}
                {field.multiline ? (
                  <textarea name={field.name} rows={3} maxLength={field.maxLength} defaultValue={values[field.name]} className={INPUT} />
                ) : (
                  <input
                    name={field.name}
                    type={field.type ?? 'text'}
                    required={field.required}
                    maxLength={field.maxLength}
                    defaultValue={values[field.name]}
                    className={INPUT}
                  />
                )}
                {state.fieldErrors?.[field.name] && <span className="text-xs text-red-600">{state.fieldErrors[field.name]}</span>}
              </label>
            ))}
          </div>
        </fieldset>
      ))}

      {state.message && (
        <p role="status" className={`text-sm ${state.status === 'error' ? 'text-red-600' : 'text-green-700'}`}>
          {state.message}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {pending ? 'Saving…' : 'Save details'}
      </button>
    </form>
  );
}
