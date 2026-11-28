import Link from 'next/link';
import { deleteNoteAction } from '@/features/notes/actions';
import type { Note } from '@/features/notes/types';
import { bsDateKey, bsFromIsoDate, formatPinnedDate, formatRelativeTime, pickBilingual, splitParagraphs, type Lang } from '@/lib/format';
import { editionHref, type Edition } from '@/lib/edition';

/** One of the reader's notes. `showDate` is off on a calendar day page, where
 * every note is already pinned to the day being viewed. */
export function NoteCard({ note, edition, lang, showDate = true }: { note: Note; edition: Edition; lang: Lang; showDate?: boolean }) {
  const t = (en: string, np: string) => pickBilingual(en, np, lang);
  const pinnedBs = note.date ? bsFromIsoDate(note.date) : null;

  return (
    <article className="rounded-lg border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
      {note.title && <h3 className="mb-1 font-semibold text-neutral-950 dark:text-white">{note.title}</h3>}
      <div className="space-y-2 text-sm break-words whitespace-pre-line text-neutral-700 dark:text-neutral-300">
        {splitParagraphs(note.body).map((paragraph, i) => (
          <p key={i}>{paragraph}</p>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-neutral-500">
        {showDate && note.date && (
          pinnedBs ? (
            <Link href={editionHref(edition, `/calendar/${bsDateKey(pinnedBs)}`)} className="rounded-full bg-brand/10 px-2 py-0.5 font-medium text-brand hover:underline">
              📅 {formatPinnedDate(note.date, lang)}
            </Link>
          ) : (
            <span className="rounded-full bg-neutral-100 px-2 py-0.5 dark:bg-neutral-800">📅 {formatPinnedDate(note.date, lang)}</span>
          )
        )}
        <span>{t('Edited', 'सम्पादित')} {formatRelativeTime(note.updated_at, lang)}</span>
        <span className="ml-auto flex gap-3">
          <Link href={editionHref(edition, `/me/notes/${note.id}`)} className="font-medium text-brand hover:underline">
            {t('Edit', 'सम्पादन')}
          </Link>
          <form action={deleteNoteAction.bind(null, edition, note.id)} className="contents">
            <button type="submit" className="font-medium text-red-600 hover:underline dark:text-red-400">
              {t('Delete', 'मेटाउनुहोस्')}
            </button>
          </form>
        </span>
      </div>
    </article>
  );
}
