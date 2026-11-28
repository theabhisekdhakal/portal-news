import Image from 'next/image';
import type { NewsImage } from '@/features/news/types';
import { pickBilingual, type Lang } from '@/lib/format';

/** Where photo `k` of `count` goes: after paragraph `slot(k)` (0-based), so
 * the photos are spread evenly through the story rather than piled at the
 * end — e.g. 2 photos in 6 paragraphs land after the 2nd and the 4th. A story
 * with fewer paragraphs than photos stacks the extras after its last one. */
function photoSlots(paragraphCount: number, photoCount: number): number[] {
  return Array.from({ length: photoCount }, (_, k) =>
    Math.min(paragraphCount - 1, Math.max(0, Math.round(((k + 1) * paragraphCount) / (photoCount + 1)) - 1)),
  );
}

/** An article's paragraphs with its photos (besides the cover) placed
 * between them, in the order the reporter set. */
export function ArticleBody({
  paragraphs,
  images,
  lang,
  title,
}: {
  paragraphs: string[];
  images: NewsImage[];
  lang: Lang;
  /** Alt text for an uncaptioned photo. */
  title: string;
}) {
  const slots = photoSlots(paragraphs.length, images.length);
  const photo = (image: NewsImage, index: number) => {
    const caption = pickBilingual(image.caption, image.caption_np, lang).trim();
    return (
      <figure key={`photo-${image.id}`} className="flex flex-col gap-2">
        {/* Opens the full-size original. */}
        <a href={image.image} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-lg bg-neutral-100">
          <Image
            src={image.image}
            alt={caption || `${title} — ${pickBilingual(`photo ${index + 1}`, `फोटो ${index + 1}`, lang)}`}
            width={1200}
            height={800}
            sizes="(min-width: 1024px) 760px, 100vw"
            className="h-auto w-full"
          />
        </a>
        {caption && (
          <figcaption className="text-center text-sm leading-6 tracking-normal text-neutral-500 [word-spacing:normal]">{caption}</figcaption>
        )}
      </figure>
    );
  };

  // A headline-only story has no paragraphs yet: its photos simply follow.
  if (paragraphs.length === 0) return <>{images.map(photo)}</>;

  return (
    <>
      {paragraphs.map((paragraph, i) => [
        <p key={`p-${i}`} className="whitespace-pre-line">
          {paragraph}
        </p>,
        ...images.flatMap((image, k) => (slots[k] === i ? [photo(image, k)] : [])),
      ])}
    </>
  );
}
