'use client';

import { useActionState, useEffect, useState } from 'react';
import { NewsLocationFields } from './NewsLocationFields';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { Select } from '@/components/ui/Select';
import { createReporterAction, type CreateReporterFormState } from '@/features/accounts/actions';
import type { Province } from '@/features/locations/types';
import { EDITIONS } from '@/lib/edition';

const INITIAL_STATE: CreateReporterFormState = { error: null };

const INPUT_CLASS = 'rounded-md border border-neutral-300 bg-white p-2 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100';
const LABEL_CLASS = 'flex flex-col gap-1 text-sm text-neutral-700 dark:text-neutral-300';

/** Reporter logins are only ever made here, by the superadmin — readers sign
 * themselves up, reporters can't. Share the email + password with the
 * reporter afterwards; they log in at /{edition}/login. */
export function CreateReporterForm({ provinces }: { provinces: Province[] }) {
  const [state, formAction, pending] = useActionState(createReporterAction, INITIAL_STATE);
  const [level, setLevel] = useState('ward');
  // The keyed form resets its fields after a create; reset the level with it.
  const [seenCreated, setSeenCreated] = useState(state.created);
  if (seenCreated !== state.created) {
    setSeenCreated(state.created);
    setLevel('ward');
  }

  return (
    <form
      // Remount after each successful create so every field — photo preview and
      // location pickers included — starts empty for the next reporter.
      key={state.created ?? 0}
      action={formAction}
      className="grid grid-cols-1 gap-3 rounded-lg border border-neutral-200 bg-white p-4 sm:grid-cols-2 dark:border-neutral-800 dark:bg-neutral-950"
    >
      <h2 className="text-base font-semibold text-neutral-900 sm:col-span-2 dark:text-white">Create reporter account</h2>

      <label className={LABEL_CLASS}>
        Full name
        <input name="full_name" required className={INPUT_CLASS} />
      </label>
      <label className={LABEL_CLASS}>
        Email (login)
        <input name="email" type="email" required autoComplete="off" className={INPUT_CLASS} />
      </label>
      <label className={LABEL_CLASS}>
        Password
        <PasswordInput
          name="password"
          required
          minLength={8}
          autoComplete="new-password"
          toggleLabel="Show password"
          className={`${INPUT_CLASS} w-full pr-12`}
        />
      </label>
      <label className={LABEL_CLASS}>
        Phone
        <input name="phone" type="tel" className={INPUT_CLASS} />
      </label>
      <label className={LABEL_CLASS}>
        Reporter type
        <Select
          name="reporter_level"
          value={level}
          onChange={setLevel}
          options={[
            { value: 'ward', label: 'Ward reporter — writes and submits news' },
            { value: 'district', label: 'District reporter — reviews ward submissions' },
            { value: 'national', label: 'National reporter — reviews submissions nationwide' },
            { value: 'international', label: 'International reporter — writes news, reviewed by the superadmin' },
          ]}
          className={INPUT_CLASS}
        />
      </label>
      {/* A reporter belongs to exactly one edition and logs in to that one. */}
      <label className={LABEL_CLASS}>
        Edition
        <Select
          name="edition"
          defaultValue={EDITIONS[0]}
          options={EDITIONS.map((edition) => ({ value: edition, label: edition === 'np' ? 'Nepali (/np)' : 'English (/en)' }))}
          className={INPUT_CLASS}
        />
      </label>
      <PhotoField />
      <label className={`${LABEL_CLASS} sm:col-span-2`}>
        Designation (shown on their public profile)
        <input name="designation" placeholder="e.g. Kathmandu Correspondent" className={INPUT_CLASS} />
      </label>

      {/* Only ward and district reporters are tied to a place; a national
          reporter reviews across the whole edition, an international one only writes. */}
      {(level === 'ward' || level === 'district') && (
        <div className="sm:col-span-2">
          <NewsLocationFields
            provinces={provinces}
            scopeLevel="national"
            hint={
              level === 'ward'
                ? "Required — this ward reporter's submissions go to the district reporter of this ward's district (and the superadmin)."
                : 'Optional — with a ward, this district reporter reviews only that district; without one, their whole edition.'
            }
          />
        </div>
      )}

      {state.error && <p className="text-sm text-red-600 sm:col-span-2">{state.error}</p>}

      <button
        type="submit"
        disabled={pending}
        className="self-start rounded-md bg-brand px-4 py-2 text-sm font-medium text-white disabled:opacity-50 sm:col-span-2"
      >
        {pending ? 'Creating…' : 'Create reporter'}
      </button>
    </form>
  );
}

/** Photo input + local preview. Lives inside the keyed form, so the preview is
 * dropped (and its blob URL freed) when the form resets after a create. */
function PhotoField() {
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  useEffect(() => () => {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
  }, [photoPreview]);

  return (
    <div className="flex items-center gap-4 sm:col-span-2">
      {photoPreview ? (
        // eslint-disable-next-line @next/next/no-img-element -- local blob: preview, not an API image
        <img src={photoPreview} alt="Reporter photo preview" className="h-20 w-20 shrink-0 rounded-full object-cover" />
      ) : (
        <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-xs text-neutral-400 dark:bg-neutral-900">
          No photo
        </span>
      )}
      <label className={`${LABEL_CLASS} flex-1`}>
        Photo (required, shown on their public profile)
        <input
          name="photo"
          type="file"
          accept="image/*"
          required
          className={INPUT_CLASS}
          onChange={(e) => {
            const file = e.target.files?.[0];
            setPhotoPreview(file ? URL.createObjectURL(file) : null);
          }}
        />
      </label>
    </div>
  );
}
