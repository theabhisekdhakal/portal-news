import { moderateCommentAction } from '@/features/news/actions';
import type { Comment } from '@/features/news/types';
import { formatRelativeTime } from '@/lib/format';

export function CommentModerationRow({ comment }: { comment: Comment }) {
  const approve = moderateCommentAction.bind(null, comment.id, 'approved');
  const reject = moderateCommentAction.bind(null, comment.id, 'rejected');

  return (
    <li className="py-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-neutral-900">{comment.user.full_name}</p>
          <p className="mt-1 text-sm text-neutral-700">{comment.body}</p>
          <p className="mt-1 text-xs text-neutral-400">{formatRelativeTime(comment.created_at)}</p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
            comment.status === 'pending'
              ? 'bg-amber-100 text-amber-800'
              : comment.status === 'approved'
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-red-100 text-red-800'
          }`}
        >
          {comment.status}
        </span>
      </div>
      {comment.status === 'pending' && (
        <div className="mt-2 flex gap-3">
          <form action={approve}>
            <button type="submit" className="text-sm font-medium text-emerald-700 hover:underline">
              Approve
            </button>
          </form>
          <form action={reject}>
            <button type="submit" className="text-sm font-medium text-red-600 hover:underline">
              Reject
            </button>
          </form>
        </div>
      )}
    </li>
  );
}
