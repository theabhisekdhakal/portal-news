import Link from 'next/link';
import { ReviewDecisionButtons } from './ReviewDecisionButtons';
import type { NewsFormState } from '@/features/news/actions';
import type { NewsListItem } from '@/features/news/types';
import { authorDisplayName, pickBilingual, scopeLabel, type Lang } from '@/lib/format';

export function ReviewQueueRow({
  article,
  reviewHref,
  approveAction,
  rejectAction,
  lang = 'en',
}: {
  article: NewsListItem;
  /** The full-article review page — the public article page 404s for a
   * submission until it is published. */
  reviewHref: string;
  approveAction: (prev: NewsFormState, formData: FormData) => Promise<NewsFormState>;
  rejectAction: (prev: NewsFormState, formData: FormData) => Promise<NewsFormState>;
  /** The dashboard's language — the superadmin's queue stays English. */
  lang?: Lang;
}) {
  const t = (en: string, np: string) => pickBilingual(en, np, lang);
  return (
    <li className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 py-4">
      <div className="min-w-0">
        <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-500">
          <span>{authorDisplayName(article.author, lang)}</span>
          <span aria-hidden>·</span>
          <span>{pickBilingual(article.category.name, article.category.name_np, lang)}</span>
          <span aria-hidden>·</span>
          <span>{scopeLabel(article.scope_level, lang)}</span>
          {article.details_status === 'pending_review' && (
            <span className="rounded bg-brand px-1.5 py-0.5 font-semibold text-white uppercase">{t('Breaking details', 'ताजा खबरको विवरण')}</span>
          )}
        </div>
        <Link href={reviewHref} className="font-semibold text-neutral-900 hover:underline dark:text-neutral-100">
          {article.title}
        </Link>
        {article.excerpt && (
          <p className="mt-1 line-clamp-2 text-sm text-neutral-600 dark:text-neutral-400">{article.excerpt}</p>
        )}
        <Link href={reviewHref} className="mt-1 inline-block text-sm font-medium text-brand hover:underline">
          {t('Read full article →', 'पूरा समाचार पढ्नुहोस् →')}
        </Link>
      </div>
      <ReviewDecisionButtons approveAction={approveAction} rejectAction={rejectAction} lang={lang} />
    </li>
  );
}
