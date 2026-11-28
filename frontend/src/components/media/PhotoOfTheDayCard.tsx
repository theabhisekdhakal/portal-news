import Image from 'next/image';
import Link from 'next/link';
import { setPhotoLikedAction } from '@/features/media/actions';
import type { PhotoOfTheDay } from '@/features/media/types';
import { formatCount, formatPublishedDateTime, pickBilingual, type Lang } from '@/lib/format';
import { editionHref, type Edition } from '@/lib/edition';

interface PhotoProps {
  photo: PhotoOfTheDay;
  lang?: Lang;
  edition: Edition;
  /** Logged-in readers get a working like button; everyone else a link to log in. */
  isAuthenticated: boolean;
}

/**
 * The photo of the day — only the image, with where it was taken, when it was
 * published, and its likes and comments (no title or description).
 * `section` is the block on the home (below Entertainment), calendar and
 * rashifal pages, linking through to the photo's own page. `full` is the
 * version on that page, above its comments. Both cap the image at max-w-2xl
 * so it doesn't dominate wide screens.
 */
export function PhotoOfTheDayCard({
  photo,
  lang = 'en',
  edition,
  isAuthenticated,
  variant = 'full',
  className = '',
}: PhotoProps & { variant?: 'section' | 'full'; className?: string }) {
  const location = pickBilingual(photo.location, photo.location_np, lang);
  const pageHref = editionHref(edition, `/photo-of-the-day/${photo.id}`);
  const meta = <PhotoMeta photo={photo} lang={lang} edition={edition} isAuthenticated={isAuthenticated} commentsHref={`${pageHref}#comments`} />;

  if (variant === 'section') {
    return (
      <section className={className}>
        <div className="mb-6 flex items-center justify-between border-b-2 border-brand pb-2">
          <h2 className="text-xl font-extrabold tracking-wide text-neutral-900 uppercase sm:text-2xl">
            {pickBilingual('Photo of the Day', 'आजको तस्बिर', lang)}
          </h2>
          <Link href={editionHref(edition, '/photo-of-the-day')} className="text-sm font-semibold text-brand hover:underline">
            {pickBilingual('See all', 'सबै हेर्नुहोस्', lang)}
          </Link>
        </div>
        <div className="mx-auto max-w-2xl">
          <Link href={pageHref} className="group block">
            <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-neutral-100">
              <Image
                src={photo.image}
                alt={location}
                fill
                sizes="(min-width: 768px) 672px, 100vw"
                className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              />
            </div>
          </Link>
          {meta}
        </div>
      </section>
    );
  }

  return (
    <figure className={`mx-auto max-w-2xl ${className}`}>
      <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-neutral-100">
        <Image src={photo.image} alt={location} fill priority sizes="(min-width: 768px) 672px, 100vw" className="object-cover" />
      </div>
      <figcaption>{meta}</figcaption>
    </figure>
  );
}

/** 📍 location · 🕒 publish time on the left, ♥ like + 💬 comment count on the right. */
function PhotoMeta({ photo, lang = 'en', edition, isAuthenticated, commentsHref }: PhotoProps & { commentsHref: string }) {
  const location = pickBilingual(photo.location, photo.location_np, lang);

  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-neutral-600">
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="font-medium text-neutral-900">📍 {location}</span>
        <time dateTime={photo.published_at}>🕒 {formatPublishedDateTime(photo.published_at, lang)}</time>
      </p>
      <div className="flex items-center gap-2">
        <PhotoLikeButton photo={photo} lang={lang} edition={edition} isAuthenticated={isAuthenticated} />
        <Link
          href={commentsHref}
          className="flex items-center gap-1.5 rounded-full border border-neutral-300 px-3 py-1.5 font-medium hover:border-brand hover:text-brand"
        >
          💬 {formatCount(photo.comment_count, lang)}
          <span className="sr-only">{pickBilingual('comments', 'प्रतिक्रियाहरू', lang)}</span>
        </Link>
      </div>
    </div>
  );
}

function PhotoLikeButton({ photo, lang = 'en', edition, isAuthenticated }: PhotoProps) {
  const label = (
    <>
      <span aria-hidden className={photo.liked ? 'text-red-600' : ''}>
        {photo.liked ? '♥' : '♡'}
      </span>
      {formatCount(photo.like_count, lang)}
    </>
  );
  const className = `flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-medium transition-colors ${
    photo.liked ? 'border-red-200 bg-red-50 text-red-700' : 'border-neutral-300 hover:border-red-300 hover:text-red-600'
  }`;

  if (!isAuthenticated) {
    return (
      <Link href={editionHref(edition, '/login')} className={className} title={pickBilingual('Log in to like', 'मन पराउन लग इन गर्नुहोस्', lang)}>
        {label}
      </Link>
    );
  }

  return (
    <form action={setPhotoLikedAction.bind(null, edition, photo.id, !photo.liked)}>
      <button
        type="submit"
        aria-pressed={photo.liked}
        aria-label={pickBilingual(photo.liked ? 'Unlike' : 'Like', photo.liked ? 'मन नपराउनुहोस्' : 'मन पराउनुहोस्', lang)}
        className={className}
      >
        {label}
      </button>
    </form>
  );
}
