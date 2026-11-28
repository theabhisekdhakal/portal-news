'use client';

import { useActionState } from 'react';
import type { CommentFormState } from '@/features/news/actions';
import { pickBilingual, type Lang } from '@/lib/format';

const INITIAL_STATE: CommentFormState = { error: null, submitted: false };

/** `moderated` (article comments) says the comment awaits approval; photo
 * comments go live at once, so the re-rendered list is confirmation enough. */
export function CommentForm({
  action,
  lang,
  moderated = true,
}: {
  action: (prev: CommentFormState, formData: FormData) => Promise<CommentFormState>;
  lang: Lang;
  moderated?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, INITIAL_STATE);
  const t = (en: string, np: string) => pickBilingual(en, np, lang);

  return (
    <form action={formAction} className="mt-2 flex flex-col gap-2 sm:mt-4">
      <textarea
        name="body"
        rows={3}
        required
        placeholder={t('Add a comment…', 'प्रतिक्रिया लेख्नुहोस्…')}
        className="rounded-md border border-neutral-300 p-2 text-sm focus:border-indigo-500 focus:outline-none"
      />
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {/* Comments are moderated: a new one stays hidden until a superadmin
          approves it, so say so rather than have it silently not appear. */}
      {moderated && state.submitted && (
        <p className="text-sm text-emerald-700">
          {t(
            'Thanks — your comment was received and will appear once it has been approved.',
            'धन्यवाद — तपाईंको प्रतिक्रिया प्राप्त भयो, स्वीकृत भएपछि देखिनेछ।',
          )}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="self-start rounded-md bg-indigo-600 px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
      >
        {pending ? t('Posting…', 'पठाउँदै…') : t('Post comment', 'प्रतिक्रिया पठाउनुहोस्')}
      </button>
    </form>
  );
}
