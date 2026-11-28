'use server';

import { revalidatePath } from 'next/cache';
import { ApiError, apiErrorMessage, apiFieldErrors } from '@/lib/api-client';
import { isEdition, toApiEdition, type Edition } from '@/lib/edition';
import { getSession } from '@/lib/session';
import { flashToast } from '@/lib/toast';
import { createPhotoOfTheDay, deletePhotoOfTheDay, postPhotoComment, setPhotoLiked } from './api';

export interface PhotoOfTheDayFormState {
  error: string | null;
  fieldErrors?: Record<string, string>;
}

/** The photo shows on the home, calendar, rashifal and photo-of-the-day pages
 * of both editions, plus the superadmin table. */
function revalidatePhotos() {
  revalidatePath('/', 'layout');
}

/** Superadmin only — the dashboard layout hides the form from everyone else,
 * and Django's IsSuperadminOrReadOnly rejects any other token regardless. */
export async function createPhotoOfTheDayAction(_prev: PhotoOfTheDayFormState, formData: FormData): Promise<PhotoOfTheDayFormState> {
  const session = await getSession('admin');
  if (!session.accessToken) return { error: 'You must be logged in.' };

  const text = (name: string) => String(formData.get(name) ?? '').trim();
  const edition = text('edition');
  const location = text('location');
  const publishedAt = text('published_at');
  const image = formData.get('image');

  if (!location || !isEdition(edition)) {
    return { error: 'Edition and location are required.' };
  }
  if (!(image instanceof File) || image.size === 0) {
    return { error: 'Choose a photo to upload.' };
  }

  try {
    await createPhotoOfTheDay(
      {
        edition: toApiEdition(edition),
        image,
        location,
        location_np: text('location_np'),
        // <input type="datetime-local"> has no zone — the superadmin is
        // entering Nepal time. Blank means "publish now".
        published_at: publishedAt ? `${publishedAt}:00+05:45` : undefined,
      },
      session.accessToken,
    );
    await flashToast('Photo of the day published.');
  } catch (error) {
    if (error instanceof ApiError) {
      return { error: apiErrorMessage(error, 'Could not publish the photo.'), fieldErrors: apiFieldErrors(error) };
    }
    throw error;
  }

  revalidatePhotos();
  return { error: null };
}

export async function deletePhotoOfTheDayAction(id: number): Promise<void> {
  const session = await getSession('admin');
  if (!session.accessToken) return;

  await deletePhotoOfTheDay(id, session.accessToken);
  await flashToast('Photo deleted.', 'info');
  revalidatePhotos();
}

/** `edition`, `id` and the target state are bound in the Server Component
 * (CLAUDE.md §5) — the button submits a like when unliked and vice versa. */
export async function setPhotoLikedAction(edition: Edition, id: number, liked: boolean): Promise<void> {
  const session = await getSession(edition);
  if (!session.accessToken) return;

  await setPhotoLiked(id, liked, session.accessToken);
  revalidatePath('/[edition]', 'layout');
}

export interface PhotoCommentFormState {
  error: string | null;
  submitted: boolean;
}

export async function addPhotoCommentAction(
  edition: Edition,
  id: number,
  _prev: PhotoCommentFormState,
  formData: FormData,
): Promise<PhotoCommentFormState> {
  const session = await getSession(edition);
  if (!session.accessToken) {
    return { error: 'You must be logged in to comment.', submitted: false };
  }

  const body = String(formData.get('body') ?? '').trim();
  if (!body) {
    return { error: 'Comment cannot be empty.', submitted: false };
  }

  try {
    await postPhotoComment(id, body, session.accessToken);
  } catch (error) {
    if (error instanceof ApiError) {
      return { error: apiErrorMessage(error, 'Could not post your comment. Please try again.'), submitted: false };
    }
    throw error;
  }

  revalidatePath('/[edition]', 'layout');
  return { error: null, submitted: true };
}
