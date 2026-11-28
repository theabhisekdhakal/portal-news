'use client';

import { useActionState, useState } from 'react';
import type { NewsFormState } from '@/features/news/actions';
import { pickBilingual, type Lang } from '@/lib/format';

const INITIAL_STATE: NewsFormState = { error: null };

/** Approve / reject (with a note for the reporter) on a `pending_review`
 * submission — shared by the review queue rows and the full-article review
 * page, so both decide through the same Server Action. */
export function ReviewDecisionButtons({
  approveAction,
  rejectAction,
  approveLabel,
  lang = 'en',
}: {
  approveAction: (prev: NewsFormState, formData: FormData) => Promise<NewsFormState>;
  rejectAction: (prev: NewsFormState, formData: FormData) => Promise<NewsFormState>;
  /** Defaults to "Approve" in `lang`. */
  approveLabel?: string;
  lang?: Lang;
}) {
  const t = (en: string, np: string) => pickBilingual(en, np, lang);
  const [approveState, submitApprove, approvePending] = useActionState(approveAction, INITIAL_STATE);
  const [rejectState, submitReject, rejectPending] = useActionState(rejectAction, INITIAL_STATE);
  const [rejecting, setRejecting] = useState(false);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <form action={submitApprove}>
          <button
            type="submit"
            disabled={approvePending || rejectPending}
            className="rounded-md bg-emerald-600 px-3.5 py-2.5 text-sm font-medium text-white disabled:opacity-50"
          >
            {approvePending ? t('Approving…', 'स्वीकृत गर्दै…') : (approveLabel ?? t('Approve', 'स्वीकृत गर्नुहोस्'))}
          </button>
        </form>
        <button
          type="button"
          onClick={() => setRejecting((v) => !v)}
          disabled={approvePending || rejectPending}
          aria-expanded={rejecting}
          className={`rounded-md border px-3.5 py-2.5 text-sm font-medium disabled:opacity-50 ${
            rejecting
              ? 'border-red-600 bg-red-600 text-white hover:bg-red-700'
              : 'border-red-300 bg-white text-red-600 hover:border-red-500 hover:bg-red-50 dark:border-red-900 dark:bg-transparent dark:hover:bg-red-950/40'
          }`}
        >
          {t('Reject', 'अस्वीकार गर्नुहोस्')}
        </button>
      </div>

      {approveState.error && <p className="text-sm text-red-600">{approveState.error}</p>}

      {rejecting && (
        <form
          action={submitReject}
          className="flex flex-col gap-2 rounded-md border border-neutral-200 p-3 dark:border-neutral-800"
        >
          <label className="flex flex-col gap-1 text-sm text-neutral-700 dark:text-neutral-300">
            {t('Reason (shown to the reporter)', 'कारण (रिपोर्टरले देख्नेछन्)')}
            <textarea
              name="note"
              rows={2}
              className="rounded-md border border-neutral-300 p-3 text-sm dark:border-neutral-700 dark:bg-neutral-900"
            />
          </label>
          {rejectState.error && <p className="text-sm text-red-600">{rejectState.error}</p>}
          <button
            type="submit"
            disabled={rejectPending}
            className="self-start rounded-md bg-red-600 px-3.5 py-2.5 text-sm font-medium text-white disabled:opacity-50"
          >
            {rejectPending ? t('Rejecting…', 'अस्वीकार गर्दै…') : t('Confirm reject', 'अस्वीकार पक्का गर्नुहोस्')}
          </button>
        </form>
      )}
    </div>
  );
}
