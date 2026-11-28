'use client';

import { useEffect, useState } from 'react';
import type { Toast, ToastType } from '@/lib/toast';

const DISMISS_AFTER_MS = 4000;

const STYLES: Record<ToastType, string> = {
  success: 'border-green-600/30 bg-green-600 text-white',
  info: 'border-neutral-700 bg-neutral-900 text-white dark:border-neutral-300 dark:bg-neutral-100 dark:text-neutral-900',
  error: 'border-red-600/30 bg-red-600 text-white',
};

const ICONS: Record<ToastType, string> = { success: '✓', info: 'i', error: '!' };

/** Shows the flash toast the root layout read from the cookie (lib/toast.ts).
 * `cookieName` comes in as a prop so this client bundle never imports the
 * server-only lib/toast module for anything but its types. */
export function Toaster({ toast, cookieName }: { toast: Toast | null; cookieName: string }) {
  const [shown, setShown] = useState<Toast | null>(toast);
  const [seenId, setSeenId] = useState(toast?.id);

  // A later layout render (after the cookie is cleared) passes `null` — that
  // must not hide a toast still on screen, so only a *new* id replaces it.
  if (toast && toast.id !== seenId) {
    setSeenId(toast.id);
    setShown(toast);
  }

  useEffect(() => {
    if (!shown) return;
    document.cookie = `${cookieName}=; path=/; max-age=0; samesite=lax`;
    const timer = setTimeout(() => setShown(null), DISMISS_AFTER_MS);
    return () => clearTimeout(timer);
  }, [shown, cookieName]);

  return (
    // Top-right on every screen size, above the sticky site header (z-40),
    // the mobile nav (z-50) and open dropdown lists (ui/Select, z-[1000]).
    <div aria-live="polite" role="status" className="pointer-events-none fixed top-4 right-4 left-4 z-[1100] flex justify-end sm:top-6 sm:right-6 sm:left-auto">
      {shown && (
        <div
          key={shown.id}
          className={`pointer-events-auto flex max-w-sm items-center gap-3 rounded-lg border px-4 py-3 text-sm font-medium shadow-lg ${STYLES[shown.type]}`}
        >
          <span aria-hidden className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/20 text-xs font-bold">
            {ICONS[shown.type]}
          </span>
          <span>{shown.message}</span>
          <button type="button" onClick={() => setShown(null)} aria-label="Dismiss" className="ml-1 shrink-0 opacity-70 hover:opacity-100">
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
