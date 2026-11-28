'use server';

import { revalidatePath, updateTag } from 'next/cache';
import { ApiError, apiErrorMessage, apiFieldErrors } from '@/lib/api-client';
import { langForEdition, toApiEdition, type Edition } from '@/lib/edition';
import { pickBilingual, setSiteNames } from '@/lib/format';
import { getSession } from '@/lib/session';
import { flashToast } from '@/lib/toast';
import { COMPANY_DETAILS_TAG, deleteEnquiry, setEnquiryRead, submitEnquiry, submitFeedback, updateCompanyDetails } from './api';
import type { CompanyDetailsPayload, CompanyDetailsText } from './types';

export interface FeedbackFormState {
  status: 'idle' | 'success' | 'error';
  message: string | null;
}

/** `edition` is bound in the feedback page (CLAUDE.md §5's leading-argument
 * `.bind()` convention) — it's stored with the message so the newsroom knows
 * which edition it was about. */
export async function submitFeedbackAction(edition: Edition, _prev: FeedbackFormState, formData: FormData): Promise<FeedbackFormState> {
  const name = String(formData.get('name') ?? '').trim();
  const email = String(formData.get('email') ?? '').trim();
  const message = String(formData.get('message') ?? '').trim();

  if (!message) {
    return { status: 'error', message: 'Please write your feedback before sending.' };
  }

  try {
    await submitFeedback({ name, email, message, edition: toApiEdition(edition) });
  } catch (error) {
    if (error instanceof ApiError) {
      return { status: 'error', message: apiErrorMessage(error, 'Could not send feedback — please try again.') };
    }
    throw error;
  }

  return { status: 'success', message: "Thanks — we've received your feedback." };
}

export interface EnquiryFormState {
  status: 'idle' | 'success' | 'error';
  message: string | null;
  /** Per-field errors from Django (e.g. `email: Enter a valid email address.`). */
  fieldErrors?: Record<string, string>;
  /** What the reader typed, echoed back on error so the form can refill it
   * (React resets a form after its action runs). */
  values?: Record<'name' | 'email' | 'phone' | 'subject' | 'message', string>;
}

/** Public "Contact us" form. `edition` is bound in the contact page, and also
 * picks the language of the messages returned here. */
export async function submitEnquiryAction(edition: Edition, _prev: EnquiryFormState, formData: FormData): Promise<EnquiryFormState> {
  const t = (en: string, np: string) => pickBilingual(en, np, langForEdition(edition));
  const payload = {
    name: String(formData.get('name') ?? '').trim(),
    email: String(formData.get('email') ?? '').trim(),
    phone: String(formData.get('phone') ?? '').trim(),
    subject: String(formData.get('subject') ?? '').trim(),
    message: String(formData.get('message') ?? '').trim(),
    edition: toApiEdition(edition),
  };

  const values = { name: payload.name, email: payload.email, phone: payload.phone, subject: payload.subject, message: payload.message };

  if (!payload.name || !payload.email || !payload.subject || !payload.message) {
    return { status: 'error', values, message: t('Please fill in your name, email, subject and message.', 'कृपया नाम, इमेल, विषय र सन्देश भर्नुहोस्।') };
  }

  try {
    await submitEnquiry(payload);
  } catch (error) {
    if (error instanceof ApiError) {
      return {
        status: 'error',
        values,
        message: t('Please check the highlighted fields.', 'कृपया चिन्ह लगाइएका विवरण जाँच गर्नुहोस्।'),
        fieldErrors: apiFieldErrors(error),
      };
    }
    throw error;
  }

  return {
    status: 'success',
    message: t(
      "Thanks for getting in touch — we've received your message and will reply by email.",
      'सम्पर्क गर्नुभएकोमा धन्यवाद — हामीले तपाईंको सन्देश पायौं र इमेलमार्फत जवाफ दिनेछौं।',
    ),
  };
}

export interface CompanyDetailsFormState {
  status: 'idle' | 'success' | 'error';
  message: string | null;
  fieldErrors?: Record<string, string>;
  /** What was typed, echoed back on error so the form can refill it. */
  values?: CompanyDetailsText;
}

const COMPANY_TEXT_FIELDS = [
  'name', 'name_np', 'phone', 'email', 'address', 'address_np', 'location', 'location_np',
  'tagline', 'tagline_np', 'facebook_url', 'instagram_url', 'twitter_url',
] as const satisfies readonly (keyof CompanyDetailsText)[];

/** A logo field from the form: a picked file uploads it, the "remove" box
 * clears it (back to the bundled logo), neither leaves it as it is. */
function logoField(formData: FormData, name: 'logo' | 'logo_dark'): File | null | undefined {
  const file = formData.get(name);
  if (file instanceof File && file.size > 0) return file;
  return formData.get(`${name}_clear`) ? null : undefined;
}

/** Superadmin dashboard: the site's name, logos, footer tagline/email/social
 * links and the contact page's company details. */
export async function updateCompanyDetailsAction(_prev: CompanyDetailsFormState, formData: FormData): Promise<CompanyDetailsFormState> {
  const session = await getSession('admin');
  if (!session.accessToken) return { status: 'error', message: 'Please log in again.' };

  const values = Object.fromEntries(
    COMPANY_TEXT_FIELDS.map((name) => [name, String(formData.get(name) ?? '').trim()]),
  ) as unknown as CompanyDetailsText;
  const payload: CompanyDetailsPayload = { ...values, logo: logoField(formData, 'logo'), logo_dark: logoField(formData, 'logo_dark') };

  let saved;
  try {
    saved = await updateCompanyDetails(payload, session.accessToken);
  } catch (error) {
    if (error instanceof ApiError) {
      return {
        status: 'error',
        values,
        message: apiErrorMessage(error, 'Could not save the company details.'),
        fieldErrors: apiFieldErrors(error),
      };
    }
    throw error;
  }

  // The name/logo are in every page's header, footer and title — expire the
  // cached branding and re-render everything.
  setSiteNames(saved.name, saved.name_np);
  updateTag(COMPANY_DETAILS_TAG);
  revalidatePath('/', 'layout');
  return { status: 'success', message: 'Company details saved.' };
}

/** Superadmin inbox: `id` and the target state are bound by EnquiryRow. */
export async function setEnquiryReadAction(id: number, isRead: boolean): Promise<void> {
  const session = await getSession('admin');
  if (!session.accessToken) return;

  await setEnquiryRead(id, isRead, session.accessToken);
  revalidatePath('/dashboard/superadmin', 'layout');
}

export async function deleteEnquiryAction(id: number): Promise<void> {
  const session = await getSession('admin');
  if (!session.accessToken) return;

  try {
    await deleteEnquiry(id, session.accessToken);
    await flashToast('Enquiry deleted.');
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    await flashToast(apiErrorMessage(error, 'Could not delete the enquiry.'), 'error');
  }
  revalidatePath('/dashboard/superadmin', 'layout');
}
