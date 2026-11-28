'use client';

import { useActionState } from 'react';
import { Select } from '@/components/ui/Select';
import { createPhotoOfTheDayAction, type PhotoOfTheDayFormState } from '@/features/media/actions';
import { EDITIONS } from '@/lib/edition';

const INITIAL_STATE: PhotoOfTheDayFormState = { error: null };

const FIELD = 'flex flex-col gap-1 text-sm text-neutral-700';
const INPUT = 'rounded-md border border-neutral-300 p-2';

/** Superadmin upload: just the photo, where it was taken and when it goes up. */
export function PhotoOfTheDayForm() {
  const [state, formAction, pending] = useActionState(createPhotoOfTheDayAction, INITIAL_STATE);
  const fieldError = (name: string) =>
    state.fieldErrors?.[name] && <span className="text-xs text-red-600">{state.fieldErrors[name]}</span>;

  return (
    <form action={formAction} className="grid grid-cols-1 gap-3 rounded-lg border border-neutral-200 bg-white p-4 sm:grid-cols-2">
      <label className={`${FIELD} sm:col-span-2`}>
        Photo
        <input name="image" type="file" accept="image/*" required className={INPUT} />
        {fieldError('image')}
      </label>
      <label className={FIELD}>
        Location
        <input name="location" required placeholder="e.g. Phewa Lake, Pokhara" className={INPUT} />
        {fieldError('location')}
      </label>
      <label className={FIELD}>
        Location (Nepali)
        <input name="location_np" placeholder="जस्तै: फेवाताल, पोखरा" className={INPUT} />
      </label>
      <label className={FIELD}>
        Edition
        <Select
          name="edition"
          defaultValue={EDITIONS[0]}
          error={state.fieldErrors?.edition}
          options={EDITIONS.map((edition) => ({ value: edition, label: edition === 'np' ? 'Nepali (/np)' : 'English (/en)' }))}
          className="rounded-md border border-neutral-300 bg-white p-2"
        />
      </label>
      <label className={FIELD}>
        Publish time (Nepal time)
        <input name="published_at" type="datetime-local" className={INPUT} />
        {fieldError('published_at')}
      </label>
      <p className="-mt-1 text-xs text-neutral-500 sm:col-span-2">
        Leave the publish time blank to publish now. A future time schedules it — the newest published photo is
        always the one shown as the photo of the day.
      </p>

      {state.error && <p className="text-sm text-red-600 sm:col-span-2">{state.error}</p>}

      <button
        type="submit"
        disabled={pending}
        className="self-start rounded-md bg-brand px-4 py-2 text-sm font-medium text-white disabled:opacity-50 sm:col-span-2"
      >
        {pending ? 'Publishing…' : 'Publish photo'}
      </button>
    </form>
  );
}
