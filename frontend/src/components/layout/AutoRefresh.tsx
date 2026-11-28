'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/** How often an open page re-checks for new or changed news. */
const REFRESH_INTERVAL_MS = 20_000;

/** True while the reader is typing or a dialog is open — a refresh then could
 * get in their way, so that tick is skipped (the next one catches up). */
function isBusy(): boolean {
  const active = document.activeElement;
  if (active instanceof HTMLElement && (active.isContentEditable || active.matches('input, textarea, select'))) return true;
  return document.querySelector('dialog[open]') !== null;
}

/** Keeps every server-rendered page live without a manual reload: every
 * REFRESH_INTERVAL_MS while the tab is visible (and straight away when the
 * reader comes back to it) it re-renders the route's Server Components in
 * place via `router.refresh()`, keeping scroll position and client state.
 * Publishing, reviewing or editing an article already invalidates the server
 * cache (`revalidateNews` in features/news/actions.ts), so a new story, its
 * breaking details or a review decision shows up within one interval. */
export function AutoRefresh() {
  const router = useRouter();

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible' && !isBusy()) router.refresh();
    };
    const timer = window.setInterval(refresh, REFRESH_INTERVAL_MS);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [router]);

  return null;
}
