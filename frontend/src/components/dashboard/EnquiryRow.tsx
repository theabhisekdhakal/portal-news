import { deleteEnquiryAction, setEnquiryReadAction } from '@/features/feedback/actions';
import type { Enquiry } from '@/features/feedback/types';
import { formatRelativeTime, formatShortDateTime } from '@/lib/format';
import { DeleteEnquiryButton } from './DeleteEnquiryButton';

/** One message in the superadmin's Enquiries inbox. Replies go out from the
 * superadmin's own mail client (`mailto:`), pre-addressed with the subject. */
export function EnquiryRow({ enquiry }: { enquiry: Enquiry }) {
  const toggleRead = setEnquiryReadAction.bind(null, enquiry.id, !enquiry.is_read);
  const replyHref = `mailto:${enquiry.email}?subject=${encodeURIComponent(`Re: ${enquiry.subject}`)}`;

  return (
    <li
      className={`rounded-xl border p-4 ${
        enquiry.is_read
          ? 'border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900'
          : 'border-brand/30 bg-brand/5 dark:border-brand/40 dark:bg-brand/10'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-base font-semibold text-neutral-950 dark:text-white">
            {!enquiry.is_read && <span aria-label="Unread" className="h-2 w-2 shrink-0 rounded-full bg-brand" />}
            {enquiry.subject}
          </p>
          <p className="mt-0.5 text-sm text-neutral-600 dark:text-neutral-400">
            {enquiry.name} ·{' '}
            <a href={`mailto:${enquiry.email}`} className="text-brand hover:underline">
              {enquiry.email}
            </a>
            {enquiry.phone && (
              <>
                {' '}·{' '}
                <a href={`tel:${enquiry.phone}`} className="hover:underline">
                  {enquiry.phone}
                </a>
              </>
            )}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2 text-xs text-neutral-500">
          {enquiry.edition && (
            <span className="rounded-full bg-neutral-100 px-2 py-0.5 font-semibold uppercase dark:bg-neutral-800">
              {enquiry.edition === 'ne' ? 'NP' : 'EN'}
            </span>
          )}
          <time dateTime={enquiry.created_at} title={formatShortDateTime(enquiry.created_at)}>
            {formatRelativeTime(enquiry.created_at)}
          </time>
        </div>
      </div>

      <p className="mt-3 text-sm whitespace-pre-line text-neutral-800 dark:text-neutral-200">{enquiry.message}</p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <a
          href={replyHref}
          className="rounded-md bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-dark"
        >
          Reply by email
        </a>
        <form action={toggleRead}>
          <button
            type="submit"
            className="rounded-md border border-neutral-300 px-4 py-2 text-sm font-semibold text-neutral-700 transition-colors hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
          >
            {enquiry.is_read ? 'Mark as unread' : 'Mark as read'}
          </button>
        </form>
        <DeleteEnquiryButton action={deleteEnquiryAction.bind(null, enquiry.id)} subject={enquiry.subject} />
      </div>
    </li>
  );
}
