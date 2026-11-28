import { apiFetch, toRequestBody } from '@/lib/api-client';
import type { Paginated } from '@/types/api';
import type { CompanyDetails, CompanyDetailsPayload, Enquiry, EnquiryPayload, Feedback, FeedbackPayload } from './types';

/** Cache tag for the branding read — `updateCompanyDetailsAction` expires it. */
export const COMPANY_DETAILS_TAG = 'company-details';

/** GET /company-details/ — public. Not cached, so a superadmin's edit shows at once. */
export function getCompanyDetails() {
  return apiFetch<CompanyDetails>('company-details/', { cache: 'no-store' });
}

/** GET /company-details/ for the site chrome (header, footer, titles) on every
 * page — cached, and expired by tag the moment the superadmin saves. */
export function getSiteBranding() {
  return apiFetch<CompanyDetails>('company-details/', { next: { revalidate: 3600, tags: [COMPANY_DETAILS_TAG] } });
}

/** PATCH /company-details/ — superadmin-only. Multipart when a logo is uploaded. */
export function updateCompanyDetails(payload: CompanyDetailsPayload, accessToken: string) {
  return apiFetch<CompanyDetails>('company-details/', {
    method: 'PATCH',
    body: toRequestBody(payload),
    accessToken,
    cache: 'no-store',
  });
}

/** POST /feedback/ — public, no auth: anonymous readers can submit too. */
export function submitFeedback(payload: FeedbackPayload) {
  return apiFetch<Feedback>('feedback/', {
    method: 'POST',
    body: payload,
    cache: 'no-store',
  });
}

/** POST /contact/ — public "Contact us" enquiry, no auth. */
export function submitEnquiry(payload: EnquiryPayload) {
  return apiFetch<Enquiry>('contact/', {
    method: 'POST',
    body: payload,
    cache: 'no-store',
  });
}

/** GET /enquiries/ — superadmin-only inbox, newest first, both editions. */
export function listEnquiries(accessToken: string) {
  return apiFetch<Paginated<Enquiry>>('enquiries/', {
    searchParams: { page_size: 100 },
    accessToken,
    cache: 'no-store',
  });
}

/** PATCH /enquiries/{id}/ — superadmin marks an enquiry read/unread. */
export function setEnquiryRead(id: number, isRead: boolean, accessToken: string) {
  return apiFetch<Enquiry>(`enquiries/${id}/`, {
    method: 'PATCH',
    body: { is_read: isRead },
    accessToken,
    cache: 'no-store',
  });
}

/** DELETE /enquiries/{id}/ — superadmin-only. */
export function deleteEnquiry(id: number, accessToken: string) {
  return apiFetch<void>(`enquiries/${id}/`, {
    method: 'DELETE',
    accessToken,
    cache: 'no-store',
  });
}
