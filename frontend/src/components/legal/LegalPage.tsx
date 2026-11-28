import Link from 'next/link';
import type { ReactNode } from 'react';
import { PageHero } from '@/components/ui/PageHero';
import { editionHref, type Edition } from '@/lib/edition';
import { pickBilingual, type Lang } from '@/lib/format';

export interface LegalSection {
  heading: string;
  /** Each entry is one paragraph. */
  body: ReactNode[];
}

/** Shared layout for the Privacy Policy and Terms of Use pages: the info pages'
 * red banner, then numbered sections and a contact prompt at the end. */
export function LegalPage({
  eyebrow,
  title,
  updated,
  intro,
  sections,
  lang,
  edition,
}: {
  eyebrow: string;
  title: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
  lang: Lang;
  edition: Edition;
}) {
  const t = (en: string, np: string) => pickBilingual(en, np, lang);
  // So the Nepali edition shows Devanagari digits.
  const number = (n: number) => n.toLocaleString(lang === 'np' ? 'ne-NP' : 'en-US');

  return (
    <div className="flex flex-col gap-8 sm:gap-12 lg:gap-20">
      <PageHero eyebrow={eyebrow} title={title}>
        <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-white/85 sm:mt-6 sm:text-lg">{intro}</p>
        <p className="mt-3 text-xs font-medium text-white/80 sm:mt-4 sm:text-sm">{updated}</p>
      </PageHero>

      <div className="mx-auto mb-10 w-full max-w-4xl">
        <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
          {sections.map((section, i) => (
            <section key={section.heading} className="py-5 first:pt-0 sm:py-8">
              <h2 className="flex items-center gap-3 text-lg leading-snug font-bold sm:gap-4 sm:text-2xl tracking-tight text-neutral-950 dark:text-white">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand/10 text-sm sm:h-10 sm:w-10 sm:text-base font-bold text-brand dark:bg-brand/15">
                  {number(i + 1)}
                </span>
                {section.heading}
              </h2>
              <div className="mt-3 flex flex-col gap-3 text-[15px] leading-relaxed text-black sm:mt-4 sm:gap-4 sm:pl-14 sm:text-base dark:text-white">
                {section.body.map((paragraph, j) => (
                  <p key={j}>{paragraph}</p>
                ))}
              </div>
            </section>
          ))}
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-4 rounded-2xl bg-neutral-950 p-5 sm:flex-row sm:gap-5 sm:p-8 sm:items-center dark:bg-neutral-900">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-white sm:text-xl">{t('Have a question about this page?', 'यो पृष्ठबारे कुनै प्रश्न छ?')}</h2>
            <p className="mt-1 text-sm text-neutral-300 sm:text-base">{t('Our team is happy to help.', 'हाम्रो टोली सहयोग गर्न तयार छ।')}</p>
          </div>
          <Link
            href={editionHref(edition, '/contact')}
            className="shrink-0 rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold sm:px-6 sm:py-3 sm:text-base text-white transition hover:bg-brand-dark"
          >
            {t('Contact us', 'सम्पर्क')}
          </Link>
        </div>
      </div>
    </div>
  );
}
