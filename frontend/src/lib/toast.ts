import { cookies } from 'next/headers';

/**
 * Server-only. One-shot "flash" toast: a Server Action calls `flashToast()`,
 * the root layout reads it back with `readToast()` on the re-render that
 * follows the action (or its redirect) and hands it to `<Toaster>`, which
 * shows it and clears the cookie. A cookie rather than action state because
 * the two actions that matter most (login, create article) end in a
 * `redirect()` — there is no form state left to return a message through.
 */
export const TOAST_COOKIE = 'np_toast';

export type ToastType = 'success' | 'info' | 'error';

export interface Toast {
  /** Unique per flash, so the same message twice in a row still re-shows. */
  id: string;
  message: string;
  type: ToastType;
}

export async function flashToast(message: string, type: ToastType = 'success'): Promise<void> {
  const toast: Toast = { id: crypto.randomUUID(), message, type };
  // Not httpOnly: <Toaster> deletes it from the browser once shown. The short
  // maxAge is only a backstop for a reader with JS disabled.
  (await cookies()).set(TOAST_COOKIE, JSON.stringify(toast), { sameSite: 'lax', path: '/', maxAge: 30 });
}

export async function readToast(): Promise<Toast | null> {
  const raw = (await cookies()).get(TOAST_COOKIE)?.value;
  if (!raw) return null;
  try {
    const toast = JSON.parse(raw) as Partial<Toast>;
    if (typeof toast.id !== 'string' || typeof toast.message !== 'string') return null;
    return { id: toast.id, message: toast.message, type: toast.type ?? 'success' };
  } catch {
    return null;
  }
}
