import Image from 'next/image';
import type { NewsDetail } from '@/features/news/types';
import {
  authorDisplayName,
  formatPublishedDateTime,
  newsStatusLabel,
  pickBilingual,
  scopeLabel,
  splitParagraphs,
  type Lang,
} from '@/lib/format';
import type { Edition } from '@/lib/edition';
import { ArticleBody } from '@/components/news/ArticleBody';
import { Subheading } from '@/components/news/Subheading';

/** A submission rendered in full for its reviewer — the public article page
 * only serves published stories, so this is where it is read before the
 * approve/reject decision. */
export function ReviewArticle({
  article,
  edition,
  wardLabel,
  lang = 'en',
}: {
  article: NewsDetail;
  /** The article's own edition — picks which language of its content to show. */
  edition: Edition;
  /** The article's ward resolved to names, when it has one. */
  wardLabel?: string;
  /** The dashboard's language for the labels around it — the superadmin's
   * review page stays English for a Nepali article. */
  lang?: Lang;
}) {
  const t = (en: string, np: string) => pickBilingual(en, np, lang);
  const title = pickBilingual(article.title, article.title_np, edition);
  // A live breaking headline's details under review: show what was submitted.
  const reviewingDetails = article.details_status === 'pending_review';
  const body = reviewingDetails
    ? pickBilingual(article.details_body ?? '', article.details_body_np ?? '', edition)
    : pickBilingual(article.body, article.body_np, edition);

  return (
    <article className="flex flex-col gap-5 rounded-xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-900">
      <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-neutral-600 dark:text-neutral-400">
        <div>
          <dt className="inline font-semibold">{t('Reporter', 'रिपोर्टर')}: </dt>
          <dd className="inline">{authorDisplayName(article.author, lang)}</dd>
        </div>
        <div>
          <dt className="inline font-semibold">{t('Category', 'विधा')}: </dt>
          <dd className="inline">{pickBilingual(article.category.name, article.category.name_np, edition)}</dd>
        </div>
        <div>
          <dt className="inline font-semibold">{t('Scope', 'दायरा')}: </dt>
          <dd className="inline">
            {scopeLabel(article.scope_level, lang)}
            {wardLabel && ` — ${wardLabel}`}
          </dd>
        </div>
        <div>
          <dt className="inline font-semibold">{t('Edition', 'संस्करण')}: </dt>
          <dd className="inline">{edition === 'np' ? t('Nepali', 'नेपाली') : t('English', 'अंग्रेजी')}</dd>
        </div>
        <div>
          <dt className="inline font-semibold">{t('Status', 'स्थिति')}: </dt>
          <dd className="inline">{newsStatusLabel(article.status, lang)}</dd>
        </div>
        {article.published_at && (
          <div>
            <dt className="inline font-semibold">{t('Published', 'प्रकाशित')}: </dt>
            <dd className="inline">{formatPublishedDateTime(article.published_at, edition)}</dd>
          </div>
        )}
      </dl>

      <h1 className="text-2xl leading-tight font-bold text-neutral-950 dark:text-white">{title}</h1>
      <Subheading article={article} lang={edition} className="mt-2 text-lg leading-relaxed" />

      {article.cover_image && (
        // Shown uncropped at its natural aspect ratio (`h-auto`) so the reviewer
        // sees the whole picture readers will get, not a 16:9 crop of it.
        <Image
          src={article.cover_image}
          alt={title}
          width={1600}
          height={900}
          sizes="100vw"
          className="h-auto w-full rounded-lg"
        />
      )}

      {reviewingDetails && (
        <p className="rounded-md border border-brand/30 bg-brand/5 p-3 text-sm font-semibold text-brand">
          {t(
            'Breaking news — the headline is live; these are the details submitted for review.',
            'ताजा खबर — शीर्षक प्रकाशित छ; समीक्षाका लागि पठाइएको विवरण यही हो।',
          )}
        </p>
      )}

      <div className="flex flex-col gap-4 text-base leading-relaxed text-neutral-800 dark:text-neutral-200">
        <ArticleBody paragraphs={splitParagraphs(body)} images={article.images} lang={edition} title={title} />
      </div>
    </article>
  );
}
