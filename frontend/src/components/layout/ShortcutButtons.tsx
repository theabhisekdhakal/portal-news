import Link from 'next/link';
import { pickBilingual } from '@/lib/format';
import { editionHref, langForEdition, type Edition } from '@/lib/edition';

/** The Calendar and Horoscope entry points — defined once, drawn by `ShortcutButtons` (the home
 * page's breaking-news bar, or its row when there is no breaking story) and by the right-edge dock
 * in `PageShortcuts`. */
export function getShortcutItems(edition: Edition) {
  const lang = langForEdition(edition);
  return [
    {
      href: editionHref(edition, '/calendar'),
      icon: '📅',
      title: pickBilingual('Calendar', 'पात्रो', lang),
      detail: pickBilingual("Today's date & panchang", 'आजको मिति र पञ्चाङ्ग', lang),
    },
    {
      href: editionHref(edition, '/rashifal'),
      icon: '🔮',
      title: pickBilingual('Horoscope', 'राशिफल', lang),
      detail: pickBilingual('Daily zodiac readings', 'दैनिक राशिफल', lang),
    },
  ];
}

/**
 * Calendar + Horoscope buttons in one of two shapes:
 *  - `bar`: two narrow attached buttons for the right end of the breaking-news bar — icon with
 *    the name under it (fills its height, a divider between them, icon bounces every few seconds,
 *    fills with the brand colour on hover);
 *  - `row`: two compact rounded buttons side by side, each with a line of detail, for a page's
 *    top (and the home page when there is no breaking story). They only share the width on
 *    phones; from `sm` up they keep their natural size, aligned to the right.
 */
export function ShortcutButtons({ edition, variant, only }: { edition: Edition; variant: 'bar' | 'row'; /** Limit to these hrefs. */ only?: string[] }) {
  const lang = langForEdition(edition);
  const items = getShortcutItems(edition).filter((item) => !only || only.includes(item.href));

  if (variant === 'bar') {
    return (
      <div className="flex shrink-0 self-stretch border-l border-brand/30">
        {items.map((item, i) => (
          <Link
            key={item.href}
            href={item.href}
            aria-label={item.title}
            title={item.detail}
            className={`group flex w-9 flex-col items-center justify-center gap-0.5 px-1 text-[11px] leading-none font-bold text-neutral-900 transition-colors hover:bg-brand hover:text-white focus-visible:bg-brand focus-visible:text-white sm:w-16 dark:text-neutral-100 ${
              i > 0 ? 'border-l border-brand/20' : ''
            }`}
          >
            <span aria-hidden className="icon-pop text-base leading-none sm:text-lg">
              {item.icon}
            </span>
            {/* Label hidden on mobile, visible on sm+ */}
            <span className="hidden max-w-full truncate sm:block">{item.title}</span>
          </Link>
        ))}
      </div>
    );
  }

  return (
    <nav aria-label={pickBilingual('Calendar and Horoscope', 'पात्रो र राशिफल', lang)} className="mb-4 flex gap-2 sm:justify-end">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className="nav-pop flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-brand/30 bg-brand/5 px-3 py-1.5 hover:border-brand hover:bg-brand/10 sm:flex-none dark:bg-brand/10"
        >
          <span aria-hidden className="text-xl leading-none">
            {item.icon}
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-sm font-bold text-neutral-950 dark:text-neutral-100">{item.title}</span>
            <span className="hidden truncate text-xs font-medium text-neutral-500 sm:block dark:text-neutral-400">{item.detail}</span>
          </span>
        </Link>
      ))}
    </nav>
  );
}
