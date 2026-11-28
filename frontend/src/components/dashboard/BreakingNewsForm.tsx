'use client';

import { useActionState, useState } from 'react';
import { NewsLocationFields } from './NewsLocationFields';
import { Select } from '@/components/ui/Select';
import type { NewsFormState } from '@/features/news/actions';
import { DEDICATED_SECTION_SLUGS, type CategoryTree } from '@/features/news/types';
import type { Province } from '@/features/locations/types';
import { langForEdition, type Edition } from '@/lib/edition';
import { pickBilingual } from '@/lib/format';

const INITIAL_STATE: NewsFormState = { error: null };

const FIELD_CLASS =
  'rounded-md border border-neutral-300 bg-white p-3 text-base dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100';
const LABEL_CLASS = 'flex flex-col gap-1 text-base font-medium text-neutral-700 dark:text-neutral-300';
const SECTION_TITLE_CLASS = 'text-sm font-bold tracking-wide text-neutral-400 uppercase dark:text-neutral-500';
/** news.News.title / title_np are CharField(max_length=255). */
const TITLE_MAX = 255;

/** Headline-only breaking news — publishes straight to the breaking bar, no
 * body and no review step (see createBreakingNewsAction). The bar holds the
 * 3 newest; the details are written afterwards in the normal editor
 * (NewsForm), and the story only joins its category once they are. */
export function BreakingNewsForm({
  action,
  categories,
  provinces,
  edition,
}: {
  action: (prev: NewsFormState, formData: FormData) => Promise<NewsFormState>;
  categories: CategoryTree[];
  provinces: Province[];
  edition: Edition;
}) {
  const [state, formAction, pending] = useActionState(action, INITIAL_STATE);
  // Blog/Opinion/Editorial are never breaking news — they have their own homepage section.
  const flatCategories = categories
    .flatMap((top) => [top, ...top.children])
    .filter((category) => !DEDICATED_SECTION_SLUGS.includes(category.slug));
  const isNepaliEdition = edition === 'np';
  const lang = langForEdition(edition);
  const t = (en: string, np: string) => pickBilingual(en, np, lang);
  // No Scope section — a World headline saves as international, any other as national.
  const [categoryId, setCategoryId] = useState('');
  const isWorld = flatCategories.find((c) => String(c.id) === categoryId)?.slug === 'world';
  // A failed publish hands the headline back (NewsFormState.values) — React 19
  // resets the form to its defaults afterwards. Category lives
  // in component state, which the reset leaves alone.
  const titleName = isNepaliEdition ? 'title_np' : 'title';
  const restoredTitle = state.values?.[titleName];
  const [titleLength, setTitleLength] = useState(0);

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <section className="flex flex-col gap-4 rounded-xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-900">
        <div className="flex items-center justify-between">
          <h3 className={SECTION_TITLE_CLASS}>{t('Breaking headline', 'ताजा खबरको शीर्षक')}</h3>
          <span className="flex items-center gap-1.5 rounded-full bg-brand/10 px-2.5 py-1 text-sm font-semibold text-brand dark:bg-brand/15">
            <span aria-hidden>{isNepaliEdition ? '🇳🇵' : '🇬🇧'}</span>
            {isNepaliEdition ? 'नेपाली · /np' : 'English · /en'}
          </span>
        </div>
        <p className="-mt-2 text-sm text-neutral-500 dark:text-neutral-400">
          {t(
            "Goes live on the breaking bar immediately — no review. The bar shows the 3 newest; when a 4th comes in, the oldest moves to its category. Add the full details later from My Articles — until then it won't appear in its category.",
            'समीक्षाबिना तुरुन्तै ताजा खबर बारमा प्रकाशित हुन्छ। बारमा पछिल्ला ३ वटा देखिन्छन्; चौथो आएपछि सबैभन्दा पुरानो आफ्नो विधामा जान्छ। पूरा विवरण पछि "मेरा समाचार" बाट थप्नुहोस् — त्यतिन्जेल यो आफ्नो विधामा देखिँदैन।',
          )}
        </p>

        <label className={LABEL_CLASS}>
          {t('Headline', 'शीर्षक')}
          <input
            name={titleName}
            defaultValue={restoredTitle}
            required
            maxLength={TITLE_MAX}
            aria-describedby="headline-count"
            onChange={(event) => setTitleLength(event.target.value.length)}
            className={FIELD_CLASS}
          />
          <span
            id="headline-count"
            className={`self-end text-sm font-normal ${
              titleLength >= TITLE_MAX - 15 ? 'text-amber-600 dark:text-amber-400' : 'text-neutral-500 dark:text-neutral-400'
            }`}
          >
            {titleLength}/{TITLE_MAX}
          </span>
        </label>

        <label className={`${LABEL_CLASS} sm:max-w-sm`}>
          {t('Category', 'विधा')}
          <Select
            name="category"
            required
            value={categoryId}
            onChange={setCategoryId}
            error={state.fieldErrors?.category}
            placeholder={t('Select a category', 'विधा छान्नुहोस्')}
            options={flatCategories.map((category) => ({
              value: String(category.id),
              label: pickBilingual(category.name, category.name_np, lang),
            }))}
            className={FIELD_CLASS}
          />
        </label>
      </section>

      <input type="hidden" name="scope_level" value={isWorld ? 'international' : 'national'} />
      <section className="flex flex-col gap-4 rounded-xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-900">
        <h3 className={SECTION_TITLE_CLASS}>{t('Location', 'स्थान')}</h3>
        <NewsLocationFields
          provinces={provinces}
          scopeLevel={isWorld ? 'international' : 'national'}
          hint=""
          lang={lang}
          wardError={state.fieldErrors?.ward}
        />
      </section>

      {state.error && <p className="text-base text-red-600">{state.error}</p>}

      <div>
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-brand px-6 py-3 text-base font-medium text-white disabled:opacity-50"
        >
          {pending ? t('Publishing…', 'प्रकाशित हुँदै…') : t('Publish breaking news', 'ताजा खबर प्रकाशित गर्नुहोस्')}
        </button>
      </div>
    </form>
  );
}
