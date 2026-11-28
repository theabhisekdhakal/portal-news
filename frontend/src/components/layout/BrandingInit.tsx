'use client';

import { setSiteNames } from '@/lib/format';

/** Points the browser's `siteName()` at the superadmin-set name. Rendered first
 * in the root layout's <body>, so it runs before any client component that
 * reads the name — and matches what the server rendered. */
export function BrandingInit({ name, nameNp }: { name: string; nameNp: string }) {
  setSiteNames(name, nameNp);
  return null;
}
