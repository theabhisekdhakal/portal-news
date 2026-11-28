'use client';

import Script from 'next/script';
import { startTransition, useActionState, useEffect, useRef, useState } from 'react';
import type { AuthFormState } from '@/features/accounts/actions';
import type { Lang } from '@/lib/format';
import { pickBilingual } from '@/lib/format';

const INITIAL_STATE: AuthFormState = { error: null };

type GoogleAction = (prev: AuthFormState, credential: string) => Promise<AuthFormState>;

/** The slice of Google Identity Services (https://accounts.google.com/gsi/client) used here. */
interface GoogleIdentity {
  initialize(config: { client_id: string; callback: (response: { credential?: string }) => void; ux_mode?: 'popup' }): void;
  renderButton(parent: HTMLElement, options: Record<string, string | number>): void;
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleIdentity } };
  }
}

/**
 * "Continue with Google" via Google Identity Services. GIS only hands out an
 * ID token from its own rendered button, which can't be relabelled — so that
 * button is laid invisibly over ours, and takes the click (and keyboard focus)
 * while our button shows the edition's own label. The credential goes straight
 * to `action` (`googleLoginAction` bound to the edition by the page), which
 * sets the session cookies and redirects exactly like the password login.
 */
export function GoogleSignInButton({ clientId, action, lang }: { clientId: string; action: GoogleAction; lang: Lang }) {
  const [state, dispatch, pending] = useActionState(action, INITIAL_STATE);
  const [script, setScript] = useState<'loading' | 'ready' | 'failed'>('loading');
  const wrapperRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const t = (en: string, np: string) => pickBilingual(en, np, lang);

  useEffect(() => {
    const gis = window.google?.accounts.id;
    if (script !== 'ready' || !gis || !overlayRef.current || !wrapperRef.current) return;

    gis.initialize({
      client_id: clientId,
      ux_mode: 'popup',
      callback: ({ credential }) => {
        if (credential) startTransition(() => dispatch(credential));
      },
    });
    overlayRef.current.replaceChildren();
    gis.renderButton(overlayRef.current, {
      type: 'standard',
      size: 'large',
      text: 'continue_with',
      // GIS caps the button at 400px; it only needs to cover ours.
      width: Math.min(400, Math.max(200, wrapperRef.current.offsetWidth)),
    });
  }, [script, clientId, dispatch]);

  const busy = pending || script === 'loading';

  return (
    <div>
      <Script
        src="https://accounts.google.com/gsi/client"
        strategy="afterInteractive"
        onReady={() => setScript('ready')}
        onError={() => setScript('failed')}
      />

      <div
        ref={wrapperRef}
        className="group relative rounded-lg focus-within:ring-2 focus-within:ring-brand/30"
      >
        <div
          aria-hidden
          className={`flex w-full items-center justify-center gap-3 rounded-lg border border-neutral-300 bg-white px-4 py-2.5 text-base font-semibold text-neutral-700 transition group-hover:border-neutral-400 group-hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:group-hover:border-neutral-600 dark:group-hover:bg-neutral-800 ${busy || script === 'failed' ? 'opacity-60' : ''}`}
        >
          {busy ? (
            <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6 shrink-0 animate-spin">
              <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" className="opacity-25" />
              <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </svg>
          ) : (
            <GoogleLogo />
          )}
          {pending ? t('Signing in…', 'साइन इन हुँदै…') : t('Continue with Google', 'Google बाट जारी राख्नुहोस्')}
        </div>

        {/* Google's own button, invisible but on top so it receives the click. */}
        <div
          ref={overlayRef}
          className={`absolute inset-0 flex items-center justify-center overflow-hidden opacity-0 ${busy || script === 'failed' ? 'pointer-events-none' : ''}`}
        />
      </div>

      {(state.error || script === 'failed') && (
        <p role="alert" className="mt-2 text-center text-sm text-red-600 dark:text-red-400">
          {state.error ??
            t(
              'Could not load Google sign-in. Check your connection or ad blocker, or use email instead.',
              'Google साइन-इन लोड हुन सकेन। इन्टरनेट वा एड ब्लकर जाँच गर्नुहोस्, वा इमेल प्रयोग गर्नुहोस्।',
            )}
        </p>
      )}
    </div>
  );
}

function GoogleLogo() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-6 w-6 shrink-0">
      <path
        fill="#4285F4"
        d="M23.52 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.47c-.28 1.5-1.13 2.77-2.4 3.62v3h3.87c2.27-2.09 3.58-5.17 3.58-8.81Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.92l-3.87-3c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.27v3.1C3.25 21.3 7.31 24 12 24Z"
      />
      <path fill="#FBBC05" d="M5.27 14.27a7.2 7.2 0 0 1 0-4.54v-3.1H1.27a12 12 0 0 0 0 10.74l4-3.1Z" />
      <path
        fill="#EA4335"
        d="M12 4.77c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.94 1.19 15.23 0 12 0 7.31 0 3.25 2.7 1.27 6.63l4 3.1C6.22 6.88 8.87 4.77 12 4.77Z"
      />
    </svg>
  );
}
