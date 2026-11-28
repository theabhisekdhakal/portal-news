import { CommentModerationRow } from "@/components/dashboard/CommentModerationRow";
import { EmptyState } from "@/components/ui/EmptyState";
import { listAllComments } from "@/features/news/api";
import { getSession } from "@/lib/session";

export const metadata = { title: "Comment moderation" };

export default async function CommentModerationPage() {
  const session = await getSession('admin');
  if (!session.accessToken) return null;
  const comments = await listAllComments(session.accessToken);
  const pending = comments.results.filter((c) => c.status === "pending");
  const decided = comments.results.filter((c) => c.status !== "pending");

  return (
    <div>
      <h1 className="mb-4 text-xl font-bold text-neutral-950 dark:text-white">Comment moderation</h1>

      {/* Side by side on wide screens instead of one narrow centered column —
          there's no reason a comment feed needs to be capped once the
          dashboard shell itself uses the full viewport. */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <div>
          <h2 className="mb-2 text-sm font-semibold tracking-wide text-neutral-500 uppercase">
            Pending ({pending.length})
          </h2>
          {pending.length === 0 ? (
            <EmptyState title="Nothing waiting for review" />
          ) : (
            <ul className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {pending.map((comment) => (
                <CommentModerationRow key={comment.id} comment={comment} />
              ))}
            </ul>
          )}
        </div>

        {decided.length > 0 && (
          <div>
            <h2 className="mb-2 text-sm font-semibold tracking-wide text-neutral-500 uppercase">Decided</h2>
            <ul className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {decided.map((comment) => (
                <CommentModerationRow key={comment.id} comment={comment} />
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
