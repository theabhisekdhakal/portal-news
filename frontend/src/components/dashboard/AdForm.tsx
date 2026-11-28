'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { Select } from '@/components/ui/Select';
import { createAdAction, type AdFormState } from '@/features/ads/actions';
import type { AdSlot, Advertisement } from '@/features/ads/types';
import { EDITIONS, fromApiEdition } from '@/lib/edition';

const SLOTS: AdSlot[] = ['home_top', 'home_side', 'article_inline', 'article_bottom'];

const INITIAL_STATE: AdFormState = { error: null };

/** Creates an ad, or — given `ad` plus `action` (updateAdAction bound to its id
 * in the edit page) — edits that ad with its current values filled in. */
export function AdForm({
  ad,
  action = createAdAction,
}: {
  ad?: Advertisement;
  action?: (prev: AdFormState, formData: FormData) => Promise<AdFormState>;
}) {
  const [state, formAction, pending] = useActionState(action, INITIAL_STATE);
  const isEdit = Boolean(ad);

  return (
    <form action={formAction} className="grid grid-cols-1 gap-3 rounded-lg border border-neutral-200 bg-white p-4 sm:grid-cols-2">
      <label className="flex flex-col gap-1 text-sm text-neutral-700">
        Advertiser
        <input name="advertiser" required defaultValue={ad?.advertiser} className="rounded-md border border-neutral-300 p-2" />
      </label>
      <label className="flex flex-col gap-1 text-sm text-neutral-700">
        Slot
        <Select
          name="slot"
          defaultValue={ad?.slot ?? SLOTS[0]}
          error={state.fieldErrors?.slot}
          options={SLOTS.map((slot) => ({ value: slot, label: slot }))}
          className="rounded-md border border-neutral-300 bg-white p-2"
        />
      </label>
      {/* An ad runs in exactly one edition — each edition only ever shows its own. */}
      <label className="flex flex-col gap-1 text-sm text-neutral-700">
        Edition
        <Select
          name="edition"
          defaultValue={ad ? fromApiEdition(ad.edition) : EDITIONS[0]}
          error={state.fieldErrors?.edition}
          options={EDITIONS.map((edition) => ({ value: edition, label: edition === 'np' ? 'Nepali (/np)' : 'English (/en)' }))}
          className="rounded-md border border-neutral-300 bg-white p-2"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm text-neutral-700">
        Link URL
        <input name="link_url" type="url" required defaultValue={ad?.link_url} className="rounded-md border border-neutral-300 p-2" />
      </label>
      <label className="flex flex-col gap-1 text-sm text-neutral-700 sm:col-span-2">
        {isEdit ? 'Banner image (leave empty to keep the current one)' : 'Banner image'}
        <input name="image" type="file" accept="image/*" required={!isEdit} className="rounded-md border border-neutral-300 p-2" />
      </label>
      <label className="flex flex-col gap-1 text-sm text-neutral-700">
        Width (px)
        <input name="width" type="number" min={50} max={2000} placeholder="e.g. 728" defaultValue={ad?.width ?? undefined} className="rounded-md border border-neutral-300 p-2" />
      </label>
      <label className="flex flex-col gap-1 text-sm text-neutral-700">
        Height (px)
        <input name="height" type="number" min={50} max={1000} placeholder="e.g. 90" defaultValue={ad?.height ?? undefined} className="rounded-md border border-neutral-300 p-2" />
      </label>
      <p className="-mt-1 text-xs text-neutral-500 sm:col-span-2">
        Leave both blank to fill the slot&apos;s standard size. When set, the banner shows at this size and shrinks
        proportionally on smaller screens.
      </p>
      <label className="flex flex-col gap-1 text-sm text-neutral-700">
        Start date
        <input name="start_date" type="date" required defaultValue={ad?.start_date} className="rounded-md border border-neutral-300 p-2" />
      </label>
      <label className="flex flex-col gap-1 text-sm text-neutral-700">
        End date
        <input name="end_date" type="date" required defaultValue={ad?.end_date} className="rounded-md border border-neutral-300 p-2" />
      </label>
      <label className="flex items-center gap-2 text-sm text-neutral-700">
        <input name="is_active" type="checkbox" defaultChecked={ad?.is_active ?? true} />
        Active
      </label>

      {state.error && <p className="text-sm text-red-600 sm:col-span-2">{state.error}</p>}

      <div className="flex items-center gap-4 sm:col-span-2">
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {isEdit ? (pending ? 'Saving…' : 'Save changes') : pending ? 'Creating…' : 'Create ad'}
        </button>
        {isEdit && (
          <Link href="/dashboard/superadmin/ads" className="text-sm font-medium text-neutral-600 hover:underline">
            Cancel
          </Link>
        )}
      </div>
    </form>
  );
}
