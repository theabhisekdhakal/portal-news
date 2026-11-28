'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { ApiError, apiErrorMessage, apiFieldErrors } from '@/lib/api-client';
import { isEdition, toApiEdition } from '@/lib/edition';
import { getSession } from '@/lib/session';
import { flashToast } from '@/lib/toast';
import { createAd, deleteAd, trackAdClick, updateAd } from './api';
import type { AdSlot, AdWritePayload } from './types';

/** Fired from AdLink's onClick alongside the outbound navigation — best-effort,
 * a failed click-tracking request must never block the reader reaching the ad. */
export async function trackAdClickAction(id: number): Promise<void> {
  try {
    await trackAdClick(id);
  } catch {
    // best-effort — see comment above
  }
}

export interface AdFormState {
  error: string | null;
  /** Messages for single fields (`slot`, `edition`, …), shown under that field. */
  fieldErrors?: Record<string, string>;
}

/** An ad change shows up in the superadmin table and in every reader-facing
 * page that renders an `<AdSlot>`. */
function revalidateAds() {
  revalidatePath('/', 'layout');
}

/** The fields AdForm sends, shared by create and edit. `image` is the chosen
 * file, or undefined when none was picked (fine on edit: keeps the current banner). */
function parseAdForm(formData: FormData): { error: string } | { payload: AdWritePayload } {
  const edition = String(formData.get('edition') ?? '');
  const image = formData.get('image');
  const advertiser = String(formData.get('advertiser') ?? '').trim();
  const link_url = String(formData.get('link_url') ?? '').trim();
  const start_date = String(formData.get('start_date') ?? '');
  const end_date = String(formData.get('end_date') ?? '');

  if (!advertiser || !link_url || !start_date || !end_date || !isEdition(edition)) {
    return { error: 'Advertiser, edition, link, start date and end date are required.' };
  }

  // Optional display size: blank means "fill the slot".
  const width = Number(formData.get('width')) || null;
  const height = Number(formData.get('height')) || null;
  if ((width === null) !== (height === null)) {
    return { error: 'Set both width and height, or leave both blank.' };
  }

  return {
    payload: {
      advertiser,
      link_url,
      start_date,
      end_date,
      image: image instanceof File && image.size > 0 ? image : undefined,
      width,
      height,
      edition: toApiEdition(edition),
      slot: String(formData.get('slot') ?? 'home_top') as AdSlot,
      is_active: formData.get('is_active') === 'on',
    },
  };
}

export async function createAdAction(_prev: AdFormState, formData: FormData): Promise<AdFormState> {
  const session = await getSession('admin');
  if (!session.accessToken) return { error: 'You must be logged in.' };

  const parsed = parseAdForm(formData);
  if ('error' in parsed) return parsed;
  const { payload } = parsed;
  if (!payload.image) {
    return { error: 'Choose a banner image to upload.' };
  }

  try {
    await createAd(payload, session.accessToken);
    await (payload.is_active ? flashToast('Ad published.') : flashToast('Ad saved as inactive.', 'info'));
  } catch (error) {
    if (error instanceof ApiError) {
      return { error: apiErrorMessage(error, 'Could not create the ad.'), fieldErrors: apiFieldErrors(error) };
    }
    throw error;
  }

  revalidateAds();
  return { error: null };
}

/** Edit an existing ad; bound to its id in the edit page. Leaving the image
 * input empty keeps the current banner. */
export async function updateAdAction(id: number, _prev: AdFormState, formData: FormData): Promise<AdFormState> {
  const session = await getSession('admin');
  if (!session.accessToken) return { error: 'You must be logged in.' };

  const parsed = parseAdForm(formData);
  if ('error' in parsed) return parsed;

  try {
    await updateAd(id, parsed.payload, session.accessToken);
    await flashToast('Ad updated.');
  } catch (error) {
    if (error instanceof ApiError) {
      return { error: apiErrorMessage(error, 'Could not update the ad.'), fieldErrors: apiFieldErrors(error) };
    }
    throw error;
  }

  revalidateAds();
  redirect('/dashboard/superadmin/ads');
}

export async function toggleAdActiveAction(id: number, isActive: boolean): Promise<void> {
  const session = await getSession('admin');
  if (!session.accessToken) return;

  await updateAd(id, { is_active: isActive }, session.accessToken);
  await (isActive ? flashToast('Ad published — it is now live.') : flashToast('Ad paused.', 'info'));
  revalidateAds();
}

export async function deleteAdAction(id: number): Promise<void> {
  const session = await getSession('admin');
  if (!session.accessToken) return;

  await deleteAd(id, session.accessToken);
  revalidateAds();
}
