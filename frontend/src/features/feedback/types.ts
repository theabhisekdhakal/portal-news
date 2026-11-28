// Mirrors backend/feedback/serializers.py

import type { ApiEdition } from '@/lib/edition';

export interface FeedbackPayload {
  name: string;
  email: string;
  message: string;
  /** Which edition's feedback page it was sent from. */
  edition: ApiEdition;
}

export interface Feedback extends FeedbackPayload {
  id: number;
  created_at: string;
}

export interface EnquiryPayload {
  name: string;
  email: string;
  /** Optional — empty string when left blank. */
  phone: string;
  subject: string;
  message: string;
  /** Which edition's contact page it was sent from. */
  edition: ApiEdition;
}

/** The plain-text fields of CompanyDetailsSerializer — what the dashboard
 * form edits as text. */
export interface CompanyDetailsText {
  /** The site name everywhere (header, footer, titles, bylines) — `siteName()`. */
  name: string;
  name_np: string;
  phone: string;
  /** Contact page and footer email. */
  email: string;
  address: string;
  address_np: string;
  location: string;
  location_np: string;
  /** Footer tagline under the logo. */
  tagline: string;
  tagline_np: string;
  /** Footer/social links; blank hides that icon. */
  facebook_url: string;
  instagram_url: string;
  twitter_url: string;
}

/** CompanyDetailsSerializer — the site's branding and the contact page's
 * company details, one row for both editions. Public read, superadmin write.
 * A blank field is hidden on the page. */
export interface CompanyDetails extends CompanyDetailsText {
  /** Absolute MEDIA_URL of the masthead logo; null = the bundled logo. */
  logo: string | null;
  /** Logo for dark backgrounds (footer, dark mode); null falls back to `logo`. */
  logo_dark: string | null;
}

/** PATCH body: `File` uploads a new logo, `null` clears it, omitted leaves it. */
export interface CompanyDetailsPayload extends CompanyDetailsText {
  logo?: File | null;
  logo_dark?: File | null;
}

/** EnquiryAdminSerializer — the superadmin's Enquiries inbox. Only `is_read` is writable. */
export interface Enquiry extends Omit<EnquiryPayload, 'edition'> {
  id: number;
  edition: ApiEdition | null;
  is_read: boolean;
  created_at: string;
}
