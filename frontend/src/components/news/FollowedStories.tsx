import Link from 'next/link';
import { unfollowStory } from '@/features/news/actions';
import type { NewsListItem } from '@/features/news/types';
import { pickBilingual, type Lang } from '@/lib/format';
import { editionHref, type Edition } from '@/lib/edition';

/** The breaking stories this reader follows (cookie — see
 * features/news/actions.ts `followStory`). A headline still waiting for its
 * details says so; one whose details are out gets a direct "Read full story"
 * link. Nothing is pushed to the reader — they see it here on their next visit. */
export function FollowedStories({ items, lang, edition }: { items: NewsListItem[]; lang: Lang; edition: Edition }) {
  if (items.length === 0) return null;
  const t = (en: string, np: string) => pickBilingual(en, np, lang);

  return (
    <section className="mb-4 rounded-md border border-brand/30 bg-brand/5 px-4 py-3">
      <h2 className="text-sm font-bold tracking-wide text-brand uppercase">{t('Stories you follow', 'तपाईंले फलो गरेका समाचार')}</h2>
      <ul className="mt-2 divide-y divide-brand/15">
        {items.map((item) => {
          const href = editionHref(edition, `/news/${item.slug}`);
          const detailsOut = Boolean(item.excerpt.trim() || item.excerpt_np.trim());
          return (
            <li key={item.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
              <Link href={href} className="min-w-0 flex-1 text-base font-semibold text-neutral-900 transition-colors hover:text-brand hover:underline">
                {pickBilingual(item.title, item.title_np, lang)}
              </Link>
              {detailsOut ? (
                <Link href={href} className="rounded-sm bg-brand px-2.5 py-1 text-xs font-semibold text-white hover:opacity-90">
                  {t('Details out — Read full story', 'विस्तृत विवरण आयो — पूरा पढ्नुहोस्')}
                </Link>
              ) : (
                <span className="text-xs text-neutral-500">{t('Waiting for details…', 'विवरण पर्खँदै…')}</span>
              )}
              <form action={unfollowStory.bind(null, edition, item.slug)}>
                <button
                  type="submit"
                  aria-label={t('Stop following', 'फलो हटाउनुहोस्')}
                  title={t('Stop following', 'फलो हटाउनुहोस्')}
                  className="px-1 text-neutral-400 hover:text-neutral-700"
                >
                  ×
                </button>
              </form>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
