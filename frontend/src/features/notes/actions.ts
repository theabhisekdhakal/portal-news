'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { ApiError, apiErrorMessage } from '@/lib/api-client';
import { editionHref, type Edition } from '@/lib/edition';
import { pickBilingual } from '@/lib/format';
import { getSession } from '@/lib/session';
import { flashToast } from '@/lib/toast';
import { createNote, deleteNote, updateNote } from './api';

export interface NoteFormState {
  error: string | null;
  /** Bumped on every successful save so the form can reset itself. */
  savedAt: number | null;
}

function revalidateNotes() {
  revalidatePath('/[edition]/me/notes', 'page');
  revalidatePath('/[edition]/calendar/[bsDate]', 'page');
}

/** `noteId` is null to create a note. Both leading arguments are bound in the
 * Server Component (CLAUDE.md §5's `.bind()` convention). Editing an existing
 * note returns to the notes list once saved. */
export async function saveNoteAction(
  edition: Edition,
  noteId: number | null,
  _prev: NoteFormState,
  formData: FormData,
): Promise<NoteFormState> {
  const { accessToken, lang } = await getSession(edition);
  const t = (en: string, np: string) => pickBilingual(en, np, lang);
  if (!accessToken) return { error: t('Please log in to save notes.', 'नोट सुरक्षित गर्न लग इन गर्नुहोस्।'), savedAt: null };

  const title = String(formData.get('title') ?? '').trim();
  const body = String(formData.get('body') ?? '').trim();
  const date = String(formData.get('date') ?? '').trim() || null;
  if (!body) return { error: t('Write something in your note first.', 'पहिले नोटमा केही लेख्नुहोस्।'), savedAt: null };

  try {
    if (noteId === null) await createNote({ title, body, date }, accessToken);
    else await updateNote(noteId, { title, body, date }, accessToken);
  } catch (error) {
    if (error instanceof ApiError) {
      return { error: apiErrorMessage(error, t('Could not save your note — please try again.', 'नोट सुरक्षित गर्न सकिएन — फेरि प्रयास गर्नुहोस्।')), savedAt: null };
    }
    throw error;
  }

  revalidateNotes();
  await flashToast(t('Note saved', 'नोट सुरक्षित भयो'));
  if (noteId !== null) redirect(editionHref(edition, '/me/notes'));
  return { error: null, savedAt: Date.now() };
}

export async function deleteNoteAction(edition: Edition, noteId: number): Promise<void> {
  const { accessToken, lang } = await getSession(edition);
  if (!accessToken) redirect(editionHref(edition, '/login'));

  await deleteNote(noteId, accessToken);
  revalidateNotes();
  await flashToast(pickBilingual('Note deleted', 'नोट मेटाइयो', lang), 'info');
}
