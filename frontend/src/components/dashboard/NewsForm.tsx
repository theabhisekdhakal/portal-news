'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useActionState, useRef, useState } from 'react';
import { NewsLocationFields } from './NewsLocationFields';
import { NewsImagesField } from './NewsImagesField';
import { Select } from '@/components/ui/Select';
import type { NewsFormState } from '@/features/news/actions';
import type { CategoryTree, NewsDetail, ScopeLevel } from '@/features/news/types';
import type { Province } from '@/features/locations/types';
import { editionHref, langForEdition, type Edition } from '@/lib/edition';
import { newsStatusLabel, pickBilingual } from '@/lib/format';

// Categories whose name says the scope; every other category saves as national.
const CATEGORY_SCOPE: Record<string, ScopeLevel> = {
  world: 'international',
};

const INITIAL_STATE: NewsFormState = { error: null };

const FIELD_CLASS =
  'rounded-md border border-neutral-300 bg-white p-3 text-base dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100';
const LABEL_CLASS = 'flex flex-col gap-1 text-base font-medium text-neutral-700 dark:text-neutral-300';
const SECTION_TITLE_CLASS = 'text-sm font-bold tracking-wide text-neutral-400 uppercase dark:text-neutral-500';
/** news.News.title / title_np are CharField(max_length=255). */
const TITLE_MAX = 255;
/** news.News.subheading / subheading_np are CharField(max_length=300). */
const SUBHEADING_MAX = 300;

export function NewsForm({
  action,
  categories,
  provinces,
  article,
  wardLabel,
  canPublish = true,
  reviewedBy = 'A reviewer',
  edition,
}: {
  action: (prev: NewsFormState, formData: FormData) => Promise<NewsFormState>;
  categories: CategoryTree[];
  /** For the Location section's province -> district -> municipality -> ward cascade. */
  provinces: Province[];
  article?: NewsDetail;
  /** The article's saved ward, already resolved to names (e.g. "Ward 5,
   * Kathmandu, Kathmandu District") — the Location cascade can't pre-select it. */
  wardLabel?: string;
  /** Only a superadmin can publish/reject/archive directly; every reporter
   * level (district included) can only save a draft or submit it for review,
   * or tick Emergency (see `canPublishDirectly` in features/accounts). */
  canPublish?: boolean;
  /** Who reviews this reporter's submissions, as a sentence subject — only
   * shown when `canPublish` is false. */
  reviewedBy?: string;
  /** Which edition this article posts to — the `/[edition]/dashboard/reporter/...`
   * route it's reached through. `np` is the Nepali edition, so the Nepali
   * fields are the required ones there instead of the English ones (CLAUDE.md
   * pasted-content Phase 4: each edition is single-language, no reader toggle). */
  edition: Edition;
}) {
  const [state, formAction, pending] = useActionState(action, INITIAL_STATE);
  const flatCategories = categories.flatMap((top) => [top, ...top.children]);
  const isNepaliEdition = edition === 'np';
  const lang = langForEdition(edition);
  const t = (en: string, np: string) => pickBilingual(en, np, lang);
  // After a failed save, what the reporter submitted (see NewsFormState.values).
  // Used as the uncontrolled fields' defaults, which React 19 resets the form
  // to once the action returns. Category and status are kept in
  // component state (Select), which a reset leaves alone.
  const restored = state.values;
  const titleName = isNepaliEdition ? 'title_np' : 'title';
  const bodyName = isNepaliEdition ? 'body_np' : 'body';
  const initialTitle = restored
    ? restored[titleName]
    : // A Nepali-edition article may only have its primary `title` filled
      // (it carries the Nepali text too — see payloadFromFormData).
      isNepaliEdition
      ? article?.title_np || article?.title
      : article?.title;
  const [titleLength, setTitleLength] = useState((initialTitle ?? '').length);
  const subheadingName = isNepaliEdition ? 'subheading_np' : 'subheading';
  const initialSubheading = restored
    ? restored[subheadingName]
    : // Same fallback as the title: the primary field carries the Nepali text there.
      isNepaliEdition
      ? article?.subheading_np || article?.subheading
      : article?.subheading;
  const [subheadingLength, setSubheadingLength] = useState((initialSubheading ?? '').length);
  // A reporter can only draft/submit-for-review — a reviewer (the superadmin,
  // or a ward reporter's district reporter) verifies and publishes; Django rejects
  // anything else (news/serializers.py). An emergency goes out through the
  // "Emergency" checkbox below, straight into its category. A breaking headline already went live
  // without review, so adding its details keeps "Published" available.
  const isBreaking = article?.is_breaking ?? false;
  // A breaking headline published without its details — "Write details" on
  // the reporter dashboard lands here, so the Body box gets the focus.
  const needsDetails = isBreaking && !(article?.body.trim() || article?.body_np.trim());
  const canPublishNow = canPublish || isBreaking;
  const statusRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const emergencyDialogRef = useRef<HTMLDialogElement>(null);
  // The "Emergency" checkbox: when ticked, the main button publishes at once
  // with `is_emergency` — see payloadFromFormData in features/news/actions.ts.
  const [emergency, setEmergency] = useState(false);
  const [categoryId, setCategoryId] = useState<string>(article ? String(article.category.id) : '');
  const categorySlug = flatCategories.find((c) => String(c.id) === categoryId)?.slug;
  const impliedScope = categorySlug ? CATEGORY_SCOPE[categorySlug] : undefined;
  const scopeLevel: ScopeLevel = impliedScope ?? article?.scope_level ?? 'national';
  // Local preview of a freshly picked file, before it's ever uploaded — not an
  // API-provided image, so (unlike the saved cover below) it can't go through
  // next/image's remotePatterns and is rendered with a plain <img>.
  const [newCoverPreview, setNewCoverPreview] = useState<string | null>(null);

  // Each action result re-syncs what lives in state with what the reset puts
  // back in the DOM: the Emergency box (uncontrolled below, so the reset
  // restores it from `defaultChecked` instead of silently unticking it while
  // `emergency` stays true), and the cover preview — the file input is emptied
  // by the reset, so a preview left showing would be a lie.
  const [syncedState, setSyncedState] = useState(state);
  if (state !== syncedState) {
    setSyncedState(state);
    setEmergency(restored?.is_emergency ?? false);
    if (state.coverImageDropped) setNewCoverPreview(null);
  }

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-6">
      {/* Only picks the success toast's wording ("published" vs "changes
          saved") in updateNewsAction — never sent to Django. */}
      {article?.status === 'published' && <input type="hidden" name="was_published" value="1" />}
      {/* English and Nepali are separate, independently-written articles
          per edition (CLAUDE.md pasted-content Phase 4) — an English story
          is never auto-translated for the Nepali edition, so this editor
          only ever asks for the one language the current edition runs. */}
      <section className="flex flex-col gap-4 rounded-xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-900">
        <h3 className={SECTION_TITLE_CLASS}>{t('Content', 'सामग्री')}</h3>
        <label className={LABEL_CLASS}>
          {t('Title', 'शीर्षक')}
          <input
            name={titleName}
            defaultValue={initialTitle}
            required
            maxLength={TITLE_MAX}
            aria-describedby="title-count"
            onChange={(event) => setTitleLength(event.target.value.length)}
            className={FIELD_CLASS}
          />
          <span
            id="title-count"
            className={`self-end text-sm font-normal ${
              titleLength >= TITLE_MAX - 15 ? 'text-amber-600 dark:text-amber-400' : 'text-neutral-500 dark:text-neutral-400'
            }`}
          >
            {titleLength}/{TITLE_MAX}
          </span>
        </label>

        {/* Shown directly under the headline on the article page and on every
            news card — one or two sentences that expand on the title. */}
        <label className={LABEL_CLASS}>
          {t('Subheading', 'उपशीर्षक')}
          <textarea
            name={subheadingName}
            defaultValue={initialSubheading}
            required
            rows={2}
            maxLength={SUBHEADING_MAX}
            aria-describedby="subheading-count"
            placeholder={t(
              'One or two sentences under the headline that sum up the story',
              'शीर्षकमुनि देखिने, समाचारको सार बताउने एक-दुई वाक्य',
            )}
            onChange={(event) => setSubheadingLength(event.target.value.length)}
            className={`${FIELD_CLASS} resize-y`}
          />
          <span
            id="subheading-count"
            className={`self-end text-sm font-normal ${
              subheadingLength >= SUBHEADING_MAX - 20 ? 'text-amber-600 dark:text-amber-400' : 'text-neutral-500 dark:text-neutral-400'
            }`}
          >
            {subheadingLength}/{SUBHEADING_MAX}
          </span>
        </label>

        <label id="details" className={`${LABEL_CLASS} scroll-mt-6`}>
          {needsDetails ? t('Details of the breaking news', 'ताजा खबरको विवरण') : t('Body', 'समाचारको मुख्य भाग')}
          <textarea
            name={bodyName}
            rows={18}
            // Breaking details waiting on (or sent back from) review are what
            // the reporter is still working on — not the live body.
            defaultValue={
              restored
                ? restored[bodyName]
                : article?.details_status
                ? isNepaliEdition
                  ? article.details_body_np || article.details_body
                  : article.details_body
                : isNepaliEdition
                  ? article?.body_np || article?.body
                  : article?.body
            }
            required={!isBreaking}
            autoFocus={needsDetails}
            placeholder={needsDetails ? t('Write the full details of this breaking news…', 'यो ताजा खबरको पूरा विवरण लेख्नुहोस्…') : undefined}
            className={FIELD_CLASS}
          />
          {isBreaking && (
            <span className="text-sm font-normal text-neutral-500 dark:text-neutral-400">
              {canPublish
                ? t(
                    'Breaking news: write the full details here — it only appears in its category once they are.',
                    'ताजा खबर: पूरा विवरण यहाँ लेख्नुहोस् — विवरण लेखिएपछि मात्र यो आफ्नो विधामा देखिन्छ।',
                  )
                : t(
                    `Breaking news: write the full details here — ${reviewedBy} reviews them before they go live. The headline stays up meanwhile.`,
                    `ताजा खबर: पूरा विवरण यहाँ लेख्नुहोस् — प्रकाशित हुनुअघि ${reviewedBy}ले समीक्षा गर्नुहुन्छ। त्यतिन्जेल शीर्षक प्रकाशित नै रहन्छ।`,
                  )}
            </span>
          )}
        </label>
      </section>

      <NewsImagesField existing={article?.images ?? []} isNepaliEdition={isNepaliEdition} lang={lang} state={state} />

      {/* Details / Publishing side by side. */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="flex flex-col gap-4 rounded-xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-900">
          <h3 className={SECTION_TITLE_CLASS}>{t('Details', 'विवरण')}</h3>
          <label className={LABEL_CLASS}>
            {t('Cover image', 'कभर फोटो')}
            <input
              type="file"
              name="cover_image"
              accept="image/*"
              className={FIELD_CLASS}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) {
                  setNewCoverPreview(null);
                  return;
                }
                const reader = new FileReader();
                reader.onload = () => setNewCoverPreview(reader.result as string);
                reader.readAsDataURL(file);
              }}
            />
          </label>
          {state.coverImageDropped && !newCoverPreview && (
            <p className="text-sm text-amber-700 dark:text-amber-400">{t('Please choose the image again.', 'कृपया फोटो फेरि छान्नुहोस्।')}</p>
          )}
          {newCoverPreview ? (
            // eslint-disable-next-line @next/next/no-img-element -- local file preview, not an API-served image
            <img src={newCoverPreview} alt={t('New cover preview', 'नयाँ कभर फोटोको पूर्वावलोकन')} className="h-40 w-full rounded-md object-cover" />
          ) : (
            article?.cover_image && (
              <Image
                src={article.cover_image}
                alt={t('Current cover image', 'हालको कभर फोटो')}
                width={400}
                height={160}
                className="h-40 w-full rounded-md object-cover"
              />
            )
          )}
          <label className={LABEL_CLASS}>
            {t('Category', 'विधा')}
            <Select
              name="category"
              value={categoryId}
              onChange={setCategoryId}
              required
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

        <section className="flex flex-col gap-4 rounded-xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-900">
          <h3 className={SECTION_TITLE_CLASS}>{t('Publishing', 'प्रकाशन')}</h3>

          <label className={LABEL_CLASS}>
            {t('Status', 'स्थिति')}
            <Select
              inputRef={statusRef}
              name="status"
              error={state.fieldErrors?.status}
              defaultValue={article?.status ?? 'draft'}
              options={[
                { value: 'draft', label: newsStatusLabel('draft', lang) },
                {
                  value: 'pending_review',
                  label: canPublish ? newsStatusLabel('pending_review', lang) : t('Submit for review', 'समीक्षाका लागि पठाउनुहोस्'),
                },
                ...(canPublishNow ? [{ value: 'published', label: newsStatusLabel('published', lang) }] : []),
                ...(canPublish
                  ? [
                      { value: 'rejected', label: newsStatusLabel('rejected', lang) },
                      { value: 'archived', label: newsStatusLabel('archived', lang) },
                    ]
                  : []),
              ]}
              className={FIELD_CLASS}
            />
          </label>
          {!canPublishNow && (
            <p className="text-sm text-neutral-500 dark:text-neutral-400">
              {isNepaliEdition ? (
                <>
                  प्रकाशित हुनुअघि {reviewedBy}ले तपाईंका समाचार समीक्षा गर्नुहुन्छ — तयार भएपछि &ldquo;समीक्षाका लागि
                  पठाउनुहोस्&rdquo; छान्नुहोस्। आपतकालीन? तल <span className="font-semibold text-red-600">आपतकालीन</span> मा टिक
                  लगाउनुहोस्, वा शीर्षक मात्रको सूचनाका लागि{' '}
                  <Link href={editionHref(edition, '/dashboard/reporter/breaking')} className="font-medium text-brand hover:underline">
                    ताजा खबर
                  </Link>{' '}
                  प्रयोग गर्नुहोस्।
                </>
              ) : (
                <>
                  {reviewedBy} reviews your submissions before they go live —
                  pick &ldquo;Submit for review&rdquo; when it&apos;s ready. Emergency? Tick{' '}
                  <span className="font-semibold text-red-600">Emergency</span> below, or{' '}
                  <Link href={editionHref(edition, '/dashboard/reporter/breaking')} className="font-medium text-brand hover:underline">
                    Breaking news
                  </Link>{' '}
                  for a headline-only alert.
                </>
              )}
            </p>
          )}

          {/* Banner news: once published (after review, like any article) it
              heads the homepage banner instead of its category row, whatever
              the category — the 3 newest are shown, and a 4th pushes the
              oldest back into its category. `banner_field` tells
              payloadFromFormData the box was on the form, so an unticked box
              sends `is_banner: false`. Breaking news has its own bar. */}
          {!isBreaking && (
            <div className="flex flex-col gap-1">
              <input type="hidden" name="banner_field" value="1" />
              <label className="flex w-fit cursor-pointer items-center gap-2 text-sm font-medium text-neutral-700 dark:text-neutral-300">
                <input
                  type="checkbox"
                  name="banner"
                  value="1"
                  defaultChecked={restored?.is_banner ?? article?.is_banner ?? false}
                  className="h-4 w-4 accent-brand"
                />
                {t('Banner news — show it in the homepage banner', 'ब्यानर समाचार — गृहपृष्ठको ब्यानरमा देखाउनुहोस्')}
              </label>
              <span className="text-sm text-neutral-500 dark:text-neutral-400">
                {t(
                  'Needs a cover image. The banner shows the 3 newest; older ones move back to their category.',
                  'कभर फोटो चाहिन्छ। ब्यानरमा पछिल्ला ३ वटा देखिन्छन्; पुराना आफ्नो विधामा फर्कन्छन्।',
                )}
              </span>
            </div>
          )}

          {/* Every reporter level gets this: an emergency goes live straight
              away in its own category, with no review (news/serializers.py
              allows it for `is_emergency`). It's a full article — unlike
              Breaking news it never goes on the breaking bar. */}
          {!isBreaking && (
            <label className="flex w-fit cursor-pointer items-center gap-2 text-sm font-medium text-red-700 dark:text-red-400">
              <input
                type="checkbox"
                name="emergency"
                value="1"
                defaultChecked={restored?.is_emergency ?? false}
                onChange={(event) => setEmergency(event.target.checked)}
                className="h-4 w-4 accent-red-600"
              />
              {t('Emergency — publish immediately, without review', 'आपतकालीन — समीक्षाबिना तुरुन्तै प्रकाशित गर्नुहोस्')}
            </label>
          )}
        </section>
      </div>

      {/* No scope level dropdown — a new article saves as its category's scope
          (World -> international) or national; an edit keeps the scope it has. */}
      <input type="hidden" name="scope_level" value={scopeLevel} />
      <section className="flex flex-col gap-4 rounded-xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-900">
        <h3 className={SECTION_TITLE_CLASS}>{t('Location', 'स्थान')}</h3>
        <NewsLocationFields
          provinces={provinces}
          scopeLevel={scopeLevel}
          hint=""
          currentWardLabel={article?.ward ? (wardLabel ?? t(`ward #${article.ward}`, `वडा #${article.ward}`)) : undefined}
          lang={lang}
          wardError={state.fieldErrors?.ward}
        />
      </section>

      {state.error && <p className="text-base text-red-600">{state.error}</p>}

      <div className="flex flex-wrap gap-3">
        <button
          // An emergency asks first, in our own dialog below — window.confirm()
          // would show the site's host/IP as its title ("192.168.x.x says").
          type={emergency ? 'button' : 'submit'}
          disabled={pending}
          onClick={() => {
            // Validate before opening: once the modal is up the form behind it
            // is inert, so the browser's "fill in this field" hint can't show.
            if (emergency && formRef.current?.reportValidity()) emergencyDialogRef.current?.showModal();
          }}
          className={`rounded-md px-6 py-3 text-base font-medium text-white disabled:opacity-50 ${
            emergency ? 'bg-red-600 hover:bg-red-700' : 'bg-brand'
          }`}
        >
          {emergency
            ? pending
              ? t('Publishing…', 'प्रकाशित हुँदै…')
              : t('Emergency publish', 'आपतकालीन प्रकाशन')
            : pending
              ? t('Saving…', 'सुरक्षित हुँदै…')
              : article
                ? t('Save changes', 'परिवर्तन सुरक्षित गर्नुहोस्')
                : t('Create article', 'समाचार बनाउनुहोस्')}
        </button>

        {/* Shortcut for the Status select above — sets it to "published" and
            submits in one click, instead of picking it from the dropdown
            first. Only shown when something is actually allowed to publish
            (a district reporter/superadmin, or a breaking story's details). */}
        {canPublishNow && !emergency && (
          <button
            type="submit"
            disabled={pending}
            onClick={() => {
              if (statusRef.current) statusRef.current.value = 'published';
            }}
            className="rounded-md bg-emerald-600 px-6 py-3 text-base font-medium text-white disabled:opacity-50"
          >
            {pending ? t('Publishing…', 'प्रकाशित हुँदै…') : t('Publish', 'प्रकाशित गर्नुहोस्')}
          </button>
        )}
      </div>

      <dialog
        ref={emergencyDialogRef}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-red-200 bg-white p-6 text-neutral-900 shadow-xl backdrop:bg-black/50 dark:border-red-900 dark:bg-neutral-900 dark:text-neutral-100"
      >
        <h2 className="text-lg font-bold text-red-700 dark:text-red-400">
          🚨 {t('Publish as emergency news?', 'आपतकालीन समाचारका रूपमा प्रकाशित गर्ने?')}
        </h2>
        <p className="mt-2 text-base text-neutral-600 dark:text-neutral-300">
          {t(
            'It goes live immediately in its category, without review. Use this only for urgent news.',
            'यो समीक्षाबिना तुरुन्तै आफ्नो विधामा प्रकाशित हुन्छ। अत्यावश्यक समाचारका लागि मात्र प्रयोग गर्नुहोस्।',
          )}
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => emergencyDialogRef.current?.close()}
            className="rounded-md border border-neutral-300 px-5 py-2.5 text-base font-medium dark:border-neutral-700"
          >
            {t('Cancel', 'रद्द गर्नुहोस्')}
          </button>
          <button
            type="button"
            onClick={() => {
              emergencyDialogRef.current?.close();
              formRef.current?.requestSubmit();
            }}
            className="rounded-md bg-red-600 px-5 py-2.5 text-base font-medium text-white hover:bg-red-700"
          >
            {t('Publish now', 'अहिले प्रकाशित गर्नुहोस्')}
          </button>
        </div>
      </dialog>
    </form>
  );
}
