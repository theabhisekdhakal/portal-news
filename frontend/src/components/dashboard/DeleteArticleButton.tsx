import { deleteNewsAction } from '@/features/news/actions';
import type { Edition, SessionScope } from '@/lib/edition';
import { pickBilingual, type Lang } from '@/lib/format';

/** `scope` picks which session cookie to delete with — the owning reporter's
 * edition on the reporter dashboard, or `'admin'` on the superadmin news
 * table. `edition` is the article's own edition (its slug is only unique
 * within it). `lang` is the dashboard's language, not the article's — the
 * superadmin's table is English for both editions' articles. */
export function DeleteArticleButton({
  slug,
  edition,
  scope,
  lang = 'en',
}: {
  slug: string;
  edition: Edition;
  scope: SessionScope;
  lang?: Lang;
}) {
  const action = deleteNewsAction.bind(null, scope, edition, slug);

  return (
    <form action={action} className="contents">
      <button
        type="submit"
        className="bg-red-50 px-4 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-100 dark:bg-red-950/30 dark:text-red-400 dark:hover:bg-red-950/50"
      >
        {pickBilingual('Delete', 'मेटाउनुहोस्', lang)}
      </button>
    </form>
  );
}
