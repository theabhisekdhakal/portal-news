import { followStory, unfollowStory } from '@/features/news/actions';
import { pickBilingual, type Lang } from '@/lib/format';
import type { Edition } from '@/lib/edition';

/** Follow / stop following a breaking story in this browser (cookie-based,
 * no login). Once its details are published, the home page's FollowedStories
 * strip links straight to the full story. */
export function FollowStoryButton({
  edition,
  slug,
  following,
  lang,
}: {
  edition: Edition;
  slug: string;
  following: boolean;
  lang: Lang;
}) {
  const t = (en: string, np: string) => pickBilingual(en, np, lang);
  const action = (following ? unfollowStory : followStory).bind(null, edition, slug);

  return (
    <form action={action}>
      <button
        type="submit"
        className={
          following
            ? 'rounded-md border border-brand px-4 py-2 text-sm font-semibold text-brand hover:bg-brand/10'
            : 'rounded-md bg-brand px-4 py-2 text-sm font-semibold text-white hover:opacity-90'
        }
      >
        {following ? t('✓ Following — stop following', '✓ फलो गरिँदै — फलो हटाउनुहोस्') : t('Follow this story', 'यो समाचार फलो गर्नुहोस्')}
      </button>
    </form>
  );
}
