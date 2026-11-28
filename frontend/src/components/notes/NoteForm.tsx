'use client';

import { useActionState, useEffect, useRef } from 'react';
import type { NoteFormState } from '@/features/notes/actions';
import type { Note } from '@/features/notes/types';
import { pickBilingual, type Lang } from '@/lib/format';

const INITIAL_STATE: NoteFormState = { error: null, savedAt: null };

const inputClasses =
  'w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-400 transition focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100';

/** `action` is `saveNoteAction` bound to the edition and note id (null for a
 * new note). `fixedDate` pins the note to that AD date with no date picker —
 * used on a calendar day page; otherwise the date is an optional field. */
export function NoteForm({
  lang,
  action,
  note,
  fixedDate,
}: {
  lang: Lang;
  action: (prev: NoteFormState, formData: FormData) => Promise<NoteFormState>;
  note?: Note;
  fixedDate?: string;
}) {
  const [state, formAction, pending] = useActionState(action, INITIAL_STATE);
  const t = (en: string, np: string) => pickBilingual(en, np, lang);
  const formRef = useRef<HTMLFormElement>(null);

  // A new note clears the form once saved; an edit redirects away instead.
  useEffect(() => {
    if (state.savedAt && !note) formRef.current?.reset();
  }, [state.savedAt, note]);

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-3">
      <input
        name="title"
        type="text"
        maxLength={200}
        defaultValue={note?.title}
        placeholder={t('Title (optional)', 'शीर्षक (वैकल्पिक)')}
        className={inputClasses}
      />
      <textarea
        name="body"
        required
        rows={4}
        defaultValue={note?.body}
        placeholder={t('Write your note…', 'आफ्नो नोट लेख्नुहोस्…')}
        className={`${inputClasses} resize-y`}
      />
      {fixedDate ? (
        <input type="hidden" name="date" value={fixedDate} />
      ) : (
        <label className="flex flex-wrap items-center gap-2 text-sm text-neutral-600 dark:text-neutral-400">
          {t('Pin to a date (optional)', 'मितिमा राख्नुहोस् (वैकल्पिक)')}
          <input name="date" type="date" defaultValue={note?.date ?? ''} className={`${inputClasses} w-auto`} />
        </label>
      )}

      {state.error && (
        <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="self-start rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? t('Saving…', 'सुरक्षित गर्दै…') : note ? t('Save changes', 'परिवर्तन सुरक्षित गर्नुहोस्') : t('Add note', 'नोट थप्नुहोस्')}
      </button>
    </form>
  );
}
