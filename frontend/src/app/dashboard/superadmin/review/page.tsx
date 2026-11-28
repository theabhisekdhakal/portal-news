import { ReviewQueueRow } from "@/components/dashboard/ReviewQueueRow";
import { EmptyState } from "@/components/ui/EmptyState";
import { reviewArticleAction } from "@/features/news/actions";
import { getReviewQueue } from "@/features/news/api";
import { fromApiEdition } from "@/lib/edition";
import { getSession } from "@/lib/session";

export const metadata = { title: "Review queue" };

/** Every reporter's pending submission, from every district and both
 * editions — Django hands a superadmin the whole queue
 * (backend/news/selectors.py::review_queue). Approving here publishes it just
 * like the district reporter's own approve does. */
export default async function SuperadminReviewPage() {
  const session = await getSession('admin');
  if (!session.accessToken) return null;
  const queue = await getReviewQueue(session.accessToken);

  return (
    <div>
      <h1 className="mb-1 text-xl font-bold text-neutral-950 dark:text-white">Review queue ({queue.count})</h1>
      <p className="mb-4 text-sm text-neutral-500 dark:text-neutral-400">
        Articles reporters submitted for review. A national or international reporter&apos;s story waits on you alone; a
        ward reporter&apos;s also sits in its district reporter&apos;s queue — whoever decides first, decides.
      </p>

      {queue.results.length === 0 ? (
        <EmptyState title="Nothing waiting for review" description="Articles ward reporters submit for review will show up here." />
      ) : (
        <ul className="divide-y divide-neutral-200 dark:divide-neutral-800">
          {queue.results.map((article) => {
            const edition = fromApiEdition(article.edition);
            return (
              <ReviewQueueRow
                key={article.id}
                article={article}
                reviewHref={`/dashboard/superadmin/review/${edition}/${article.slug}`}
                approveAction={reviewArticleAction.bind(null, edition, article.slug, "approved")}
                rejectAction={reviewArticleAction.bind(null, edition, article.slug, "rejected")}
              />
            );
          })}
        </ul>
      )}
    </div>
  );
}
