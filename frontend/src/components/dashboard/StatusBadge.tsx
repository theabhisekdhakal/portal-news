import type { NewsStatus } from '@/features/news/types';
import { newsStatusLabel, type Lang } from '@/lib/format';

const STYLES: Record<NewsStatus, string> = {
  draft: 'bg-neutral-200 text-neutral-700',
  pending_review: 'bg-amber-100 text-amber-800',
  published: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-red-100 text-red-800',
  archived: 'bg-slate-200 text-slate-600',
};

export function StatusBadge({ status, lang = 'en' }: { status: NewsStatus; lang?: Lang }) {
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${STYLES[status]}`}>
      {newsStatusLabel(status, lang)}
    </span>
  );
}
