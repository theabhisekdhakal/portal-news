'use client';

import { useState, useSyncExternalStore } from 'react';
import { pickBilingual, type Lang } from '@/lib/format';

const noopSubscribe = () => () => {};

function copyWithTextarea(text: string): boolean {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    textarea.remove();
  }
}

const ICON_BUTTON_CLASS =
  'inline-flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-full text-white transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2';

/** Icon-only share bar under an article: Facebook, Instagram, X (Twitter) and
 * copy link. Instagram has no web "share a link" URL, so its button opens the
 * device's share sheet (which lists Instagram on phones) and, where there is
 * none, copies the link to paste into Instagram instead.
 *
 * The link is built from the address the reader actually opened the site on
 * (`window.location.origin`); `url` (from SITE_URL) is only the server-render
 * fallback, so an unset SITE_URL never shares a localhost link. */
export function ShareButtons({ url: fallbackUrl, title, lang }: { url: string; title: string; lang: Lang }) {
  const t = (en: string, np: string) => pickBilingual(en, np, lang);
  const [copied, setCopied] = useState<'link' | 'instagram' | null>(null);
  const url = useSyncExternalStore(
    noopSubscribe,
    () => window.location.origin + window.location.pathname,
    () => fallbackUrl,
  );

  const facebookHref = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
  const twitterHref = `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`;

  async function copy(kind: 'link' | 'instagram') {
    // The async Clipboard API only exists on HTTPS/localhost; over plain
    // HTTP fall back to a hidden textarea + execCommand, never a prompt().
    let ok = false;
    try {
      await navigator.clipboard.writeText(url);
      ok = true;
    } catch {
      ok = copyWithTextarea(url);
    }
    if (!ok) return;
    setCopied(kind);
    setTimeout(() => setCopied(null), 2500);
  }

  async function shareToInstagram() {
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        // The reader closed the share sheet — nothing to fall back to.
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }
    await copy('instagram');
  }

  const facebookLabel = t('Share on Facebook', 'फेसबुकमा सेयर गर्नुहोस्');
  const instagramLabel = t('Share on Instagram', 'इन्स्टाग्राममा सेयर गर्नुहोस्');
  const twitterLabel = t('Share on X (Twitter)', 'एक्स (ट्विटर) मा सेयर गर्नुहोस्');
  const copyLabel = t('Copy link', 'लिङ्क कपी');

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs sm:text-sm font-semibold text-neutral-700 dark:text-neutral-300">{t('Share this news', 'यो समाचार सेयर गर्नुहोस्')}</p>
      <div className="flex flex-wrap items-center gap-2">
        <a
          href={facebookHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={facebookLabel}
          title={facebookLabel}
          className={`${ICON_BUTTON_CLASS} bg-[#1877F2] focus-visible:outline-[#1877F2]`}
        >
          <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4 sm:h-5 sm:w-5 fill-current">
            <path d="M24 12.07C24 5.41 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.04V9.41c0-3.02 1.8-4.7 4.54-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.5c-1.5 0-1.96.93-1.96 1.89v2.26h3.32l-.53 3.5h-2.8V24C19.62 23.1 24 18.1 24 12.07Z" />
          </svg>
        </a>

        <button
          type="button"
          onClick={shareToInstagram}
          aria-label={instagramLabel}
          title={instagramLabel}
          className={`${ICON_BUTTON_CLASS} bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] focus-visible:outline-[#DD2A7B]`}
        >
          <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4 sm:h-5 sm:w-5 fill-none stroke-current" strokeWidth="2">
            <rect x="2" y="2" width="20" height="20" rx="5" />
            <circle cx="12" cy="12" r="4.5" />
            <circle cx="17.5" cy="6.5" r="1" className="fill-current stroke-none" />
          </svg>
        </button>

        <a
          href={twitterHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={twitterLabel}
          title={twitterLabel}
          className={`${ICON_BUTTON_CLASS} bg-black focus-visible:outline-black dark:bg-neutral-800`}
        >
          <svg aria-hidden viewBox="0 0 24 24" className="h-3.5 w-3.5 sm:h-4 sm:w-4 fill-current">
            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
          </svg>
        </a>

        <button
          type="button"
          onClick={() => copy('link')}
          aria-label={copyLabel}
          title={copyLabel}
          className="inline-flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-neutral-300 text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
        >
          {copied === 'link' ? (
            <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4 sm:h-5 sm:w-5 fill-none stroke-current" strokeWidth="2.5">
              <path d="m5 12 5 5 9-10" />
            </svg>
          ) : (
            <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4 sm:h-5 sm:w-5 fill-none stroke-current" strokeWidth="2">
              <path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1 1" />
              <path d="M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1-1" />
            </svg>
          )}
        </button>

        <span role="status" className="text-sm text-neutral-600 dark:text-neutral-400">
          {copied === 'link' && t('Link copied!', 'लिङ्क कपी भयो!')}
          {copied === 'instagram' && t('Link copied — paste in Instagram', 'लिङ्क कपी भयो — इन्स्टाग्राममा पेस्ट गर्नुहोस्')}
        </span>
      </div>
    </div>
  );
}
