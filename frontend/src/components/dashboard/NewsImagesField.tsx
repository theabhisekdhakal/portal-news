'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { MAX_NEWS_IMAGES, type NewsImage } from '@/features/news/types';
import type { NewsFormState } from '@/features/news/actions';
import { pickBilingual, type Lang } from '@/lib/format';

type PickedPhoto = { key: string; file: File; preview: string; caption: string };

const FIELD_CLASS =
  'w-full rounded-md border border-neutral-300 bg-white p-2 text-sm dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100';
const ICON_BUTTON_CLASS =
  'rounded-md border border-neutral-300 px-2 py-1 text-sm text-neutral-700 transition hover:bg-neutral-100 disabled:opacity-40 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800';

/** NewsForm's Photos section: an article's photos besides its cover, which
 * the article page spreads between the body's paragraphs. Saved photos can be
 * recaptioned, reordered and removed; new ones are picked (several at once),
 * captioned and go after them. Submits what payloadFromFormData
 * (features/news/actions.ts) reads: `keep_images` + `keep_image_captions` for
 * the saved ones, `images` + `image_captions` for the new ones. */
export function NewsImagesField({
  existing,
  isNepaliEdition,
  lang,
  state,
}: {
  existing: NewsImage[];
  isNepaliEdition: boolean;
  lang: Lang;
  /** The form's action state — a new one means the form was just reset. */
  state: NewsFormState;
}) {
  const t = (en: string, np: string) => pickBilingual(en, np, lang);
  const captionOf = (image: NewsImage) => (isNepaliEdition ? image.caption_np || image.caption : image.caption);
  const [kept, setKept] = useState(() => existing.map((image) => ({ image, caption: captionOf(image) })));
  const [picked, setPicked] = useState<PickedPhoto[]>([]);
  // The <input name="images"> that actually submits the new files: a file
  // input can't be edited, so it's refilled from `picked` on every change.
  const filesRef = useRef<HTMLInputElement>(null);

  // React 19 resets the form after every action, which empties the file input
  // — the picked photos are gone with it, so drop their previews too (the
  // form asks for them again, like the cover image).
  const [syncedState, setSyncedState] = useState(state);
  if (state !== syncedState) {
    setSyncedState(state);
    setPicked([]);
  }

  const pickedRef = useRef(picked);
  useEffect(() => {
    pickedRef.current = picked;
    if (!filesRef.current) return;
    const transfer = new DataTransfer();
    for (const photo of picked) transfer.items.add(photo.file);
    filesRef.current.files = transfer.files;
  }, [picked]);

  // Previews of removed photos are revoked in `onRemove`; the rest on unmount.
  useEffect(() => () => pickedRef.current.forEach((photo) => URL.revokeObjectURL(photo.preview)), []);

  const total = kept.length + picked.length;
  const room = MAX_NEWS_IMAGES - total;

  function addFiles(files: FileList | null) {
    if (!files) return;
    const added = Array.from(files)
      .filter((file) => file.type.startsWith('image/'))
      .slice(0, Math.max(room, 0))
      .map((file) => ({ key: `${file.name}-${file.size}-${crypto.randomUUID()}`, file, preview: URL.createObjectURL(file), caption: '' }));
    setPicked((current) => [...current, ...added]);
  }

  function move<T>(list: T[], index: number, by: number): T[] {
    const next = [...list];
    const [item] = next.splice(index, 1);
    next.splice(index + by, 0, item);
    return next;
  }

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-900">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-bold tracking-wide text-neutral-400 uppercase dark:text-neutral-500">
          {t('Photos', 'फोटोहरू')}
        </h3>
        <span className="text-sm text-neutral-500 dark:text-neutral-400">
          {total}/{MAX_NEWS_IMAGES}
        </span>
      </div>
      <p className="-mt-2 text-sm text-neutral-500 dark:text-neutral-400">
        {t(
          'More photos besides the cover. They appear between the paragraphs of the story, in this order.',
          'कभर फोटोबाहेक थप फोटोहरू। यिनीहरू यही क्रममा समाचारका अनुच्छेदहरूबीच देखिन्छन्।',
        )}
      </p>

      {/* Tells the action this form has a Photos section, so keeping none deletes them all. */}
      <input type="hidden" name="images_field" value="1" />
      <input ref={filesRef} type="file" name="images" multiple hidden tabIndex={-1} aria-hidden />

      {state.imagesDropped && picked.length === 0 && (
        <p className="text-sm text-amber-700 dark:text-amber-400">
          {t('Please choose the new photos again.', 'कृपया नयाँ फोटोहरू फेरि छान्नुहोस्।')}
        </p>
      )}

      {total > 0 && (
        <ol className="flex flex-col gap-3">
          {kept.map(({ image, caption }, index) => (
            <li key={image.id} className="flex gap-3 rounded-lg border border-neutral-200 p-3 dark:border-neutral-800">
              <input type="hidden" name="keep_images" value={image.id} />
              <Image
                src={image.image}
                alt={caption || t(`Photo ${index + 1}`, `फोटो ${index + 1}`)}
                width={128}
                height={80}
                className="h-20 w-32 shrink-0 rounded-md object-cover"
              />
              <PhotoControls
                caption={caption}
                captionName="keep_image_captions"
                onCaption={(value) => setKept((list) => list.map((k, i) => (i === index ? { ...k, caption: value } : k)))}
                onUp={index > 0 ? () => setKept((list) => move(list, index, -1)) : undefined}
                onDown={index < kept.length - 1 ? () => setKept((list) => move(list, index, 1)) : undefined}
                onRemove={() => setKept((list) => list.filter((_, i) => i !== index))}
                t={t}
              />
            </li>
          ))}
          {picked.map((photo, index) => (
            <li key={photo.key} className="flex gap-3 rounded-lg border border-dashed border-brand/40 p-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- local file preview, not an API-served image */}
              <img src={photo.preview} alt={photo.file.name} className="h-20 w-32 shrink-0 rounded-md object-cover" />
              <PhotoControls
                caption={photo.caption}
                captionName="image_captions"
                onCaption={(value) => setPicked((list) => list.map((p, i) => (i === index ? { ...p, caption: value } : p)))}
                onUp={index > 0 ? () => setPicked((list) => move(list, index, -1)) : undefined}
                onDown={index < picked.length - 1 ? () => setPicked((list) => move(list, index, 1)) : undefined}
                onRemove={() => {
                  URL.revokeObjectURL(photo.preview);
                  setPicked((list) => list.filter((_, i) => i !== index));
                }}
                badge={t('New', 'नयाँ')}
                t={t}
              />
            </li>
          ))}
        </ol>
      )}

      {room > 0 ? (
        <label className="flex cursor-pointer flex-col items-center gap-1 rounded-lg border-2 border-dashed border-neutral-300 p-5 text-center text-sm text-neutral-600 transition hover:border-brand hover:text-brand dark:border-neutral-700 dark:text-neutral-400">
          <span className="font-semibold">{t('+ Add photos', '+ फोटो थप्नुहोस्')}</span>
          <span className="text-xs">{t('You can pick several at once.', 'एकपटकमा धेरै छान्न सकिन्छ।')}</span>
          {/* No name: the files are moved into the hidden `images` input above. */}
          <input
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            onChange={(event) => {
              addFiles(event.target.files);
              event.target.value = '';
            }}
          />
        </label>
      ) : (
        <p className="text-sm text-neutral-500">
          {t(`That's the most an article can have (${MAX_NEWS_IMAGES}).`, `एउटा समाचारमा बढीमा ${MAX_NEWS_IMAGES} फोटो राख्न सकिन्छ।`)}
        </p>
      )}
    </section>
  );
}

function PhotoControls({
  caption,
  captionName,
  onCaption,
  onUp,
  onDown,
  onRemove,
  badge,
  t,
}: {
  caption: string;
  captionName: string;
  onCaption: (value: string) => void;
  onUp?: () => void;
  onDown?: () => void;
  onRemove: () => void;
  badge?: string;
  t: (en: string, np: string) => string;
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2">
      <input
        name={captionName}
        value={caption}
        onChange={(event) => onCaption(event.target.value)}
        maxLength={255}
        placeholder={t('Caption (optional)', 'क्याप्सन (ऐच्छिक)')}
        className={FIELD_CLASS}
      />
      <div className="flex flex-wrap items-center gap-2">
        {badge && <span className="rounded-sm bg-brand/10 px-1.5 py-0.5 text-xs font-semibold text-brand">{badge}</span>}
        <button type="button" onClick={onUp} disabled={!onUp} aria-label={t('Move up', 'माथि सार्नुहोस्')} className={ICON_BUTTON_CLASS}>
          ↑
        </button>
        <button type="button" onClick={onDown} disabled={!onDown} aria-label={t('Move down', 'तल सार्नुहोस्')} className={ICON_BUTTON_CLASS}>
          ↓
        </button>
        <button
          type="button"
          onClick={onRemove}
          className="ml-auto rounded-md px-2 py-1 text-sm font-medium text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
        >
          {t('Remove', 'हटाउनुहोस्')}
        </button>
      </div>
    </div>
  );
}
