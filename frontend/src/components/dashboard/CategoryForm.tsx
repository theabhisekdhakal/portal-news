'use client';

import { useActionState } from 'react';
import type { CategoryFormState } from '@/features/news/actions';
import type { ApiEdition } from '@/lib/edition';

const INITIAL_STATE: CategoryFormState = { status: 'idle', message: null };
const INPUT = 'rounded-md border border-neutral-300 p-2 text-sm dark:border-neutral-700 dark:bg-neutral-900';

export interface CategoryFormValues {
  name: string;
  name_np: string;
  slug: string;
  parent: number | null;
  edition: ApiEdition;
  show_in_menu: boolean;
  menu_order: number;
}

/** Add or edit one category. `action` is `saveCategoryAction` bound to the
 * category id (or `null` to create). `parents` are the top-level categories
 * of the same edition; `lockEdition` hides the edition picker when editing. */
export function CategoryForm({
  action,
  values,
  parents,
  submitLabel,
  lockEdition = false,
}: {
  action: (prev: CategoryFormState, formData: FormData) => Promise<CategoryFormState>;
  values: CategoryFormValues;
  parents: { id: number; name: string; edition: ApiEdition }[];
  submitLabel: string;
  lockEdition?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, INITIAL_STATE);
  const error = (name: string) =>
    state.fieldErrors?.[name] && <span className="text-xs text-red-600">{state.fieldErrors[name]}</span>;

  return (
    <form action={formAction} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <label className="flex flex-col gap-1 text-sm text-neutral-700 dark:text-neutral-300">
        Name
        <input name="name" required maxLength={100} defaultValue={values.name} className={INPUT} />
        {error('name')}
      </label>
      <label className="flex flex-col gap-1 text-sm text-neutral-700 dark:text-neutral-300">
        Name (Nepali)
        <input name="name_np" maxLength={100} defaultValue={values.name_np} className={INPUT} />
        {error('name_np')}
      </label>
      <label className="flex flex-col gap-1 text-sm text-neutral-700 dark:text-neutral-300">
        Slug <span className="text-xs text-neutral-500">(URL; blank = from name)</span>
        <input name="slug" maxLength={120} pattern="[-a-zA-Z0-9_]*" defaultValue={values.slug} className={INPUT} />
        {error('slug')}
      </label>
      {lockEdition ? (
        <input type="hidden" name="edition" value={values.edition} />
      ) : (
        <label className="flex flex-col gap-1 text-sm text-neutral-700 dark:text-neutral-300">
          Edition
          <select name="edition" defaultValue={values.edition} className={INPUT}>
            <option value="en">English (/en)</option>
            <option value="ne">Nepali (/np)</option>
          </select>
          {error('edition')}
        </label>
      )}
      <label className="flex flex-col gap-1 text-sm text-neutral-700 dark:text-neutral-300">
        Parent <span className="text-xs text-neutral-500">(same edition)</span>
        <select name="parent" defaultValue={values.parent ?? ''} className={INPUT}>
          <option value="">— None (top level) —</option>
          {parents.map((parent) => (
            <option key={parent.id} value={parent.id}>
              {parent.name}
              {lockEdition ? '' : ` (${parent.edition === 'ne' ? 'Nepali' : 'English'})`}
            </option>
          ))}
        </select>
        {error('parent')}
      </label>
      <label className="flex flex-col gap-1 text-sm text-neutral-700 dark:text-neutral-300">
        Menu position
        <input name="menu_order" type="number" min={0} max={999} defaultValue={values.menu_order} className={INPUT} />
        {error('menu_order')}
      </label>
      <label className="flex items-center gap-2 self-end pb-2 text-sm text-neutral-700 dark:text-neutral-300">
        <input type="checkbox" name="show_in_menu" defaultChecked={values.show_in_menu} />
        Show in header menu
      </label>
      <div className="flex items-end gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {pending ? 'Saving…' : submitLabel}
        </button>
        {state.message && (
          <span role="status" className={`pb-2 text-sm ${state.status === 'error' ? 'text-red-600' : 'text-green-700'}`}>
            {state.message}
          </span>
        )}
      </div>
    </form>
  );
}
