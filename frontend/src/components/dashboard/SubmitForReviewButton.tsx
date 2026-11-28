import { submitForReviewAction } from '@/features/news/actions';
import { langForEdition, type Edition } from '@/lib/edition';
import { pickBilingual } from '@/lib/format';

export function SubmitForReviewButton({ slug, edition }: { slug: string; edition: Edition }) {
  const action = submitForReviewAction.bind(null, edition, slug);

  return (
    <form action={action} className="contents">
      <button
        type="submit"
        className="bg-brand px-4 py-2 text-sm font-medium whitespace-nowrap text-white transition-colors hover:bg-brand-dark"
      >
        {pickBilingual('Submit for review', 'समीक्षाका लागि पठाउनुहोस्', langForEdition(edition))}
      </button>
    </form>
  );
}
