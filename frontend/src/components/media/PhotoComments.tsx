import Link from 'next/link';
import { CommentForm } from '@/components/news/CommentForm';
import { addPhotoCommentAction } from '@/features/media/actions';
import type { PhotoComment } from '@/features/media/types';
import { formatRelativeTime, pickBilingual, type Lang } from '@/lib/format';
import { editionHref, type Edition } from '@/lib/edition';

/** Comment thread under a photo of the day — same look as an article's, but
 * a new comment shows up straight away (no review queue). */
export function PhotoComments({
  photoId,
  comments,
  lang,
  edition,
  isAuthenticated,
}: {
  photoId: number;
  comments: PhotoComment[];
  lang: Lang;
  edition: Edition;
  isAuthenticated: boolean;
}) {
  const t = (en: string, np: string) => pickBilingual(en, np, lang);

  return (
    <section id="comments" className="mt-8 scroll-mt-4 border-t border-neutral-200 pt-6">
      <h2 className="text-lg font-semibold">
        {t('Comments', 'प्रतिक्रियाहरू')} ({comments.length})
      </h2>
      <ul className="mt-4 flex flex-col gap-4">
        {comments.map((comment) => (
          <li key={comment.id} className="text-base">
            <p className="font-medium text-neutral-800">
              {pickBilingual(comment.user.full_name, comment.user.full_name_np, lang)}
              <span suppressHydrationWarning className="ml-2 text-xs font-normal text-neutral-400">
                {formatRelativeTime(comment.created_at, lang)}
              </span>
            </p>
            <p className="text-neutral-600">{comment.body}</p>
          </li>
        ))}
      </ul>

      {isAuthenticated ? (
        <CommentForm action={addPhotoCommentAction.bind(null, edition, photoId)} lang={lang} moderated={false} />
      ) : (
        <p className="mt-4 text-sm text-neutral-500">
          <Link href={editionHref(edition, '/login')} className="font-medium text-brand hover:underline">
            {t('Log in', 'लग इन')}
          </Link>{' '}
          {t('to leave a comment.', 'प्रतिक्रिया दिन।')}
        </p>
      )}
    </section>
  );
}
