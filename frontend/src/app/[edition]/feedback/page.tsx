import { FeedbackForm } from "@/components/feedback/FeedbackForm";
import { submitFeedbackAction } from "@/features/feedback/actions";
import { pickBilingual } from "@/lib/format";
import type { Edition } from "@/lib/edition";
import { getSession } from "@/lib/session";

export const metadata = { title: "Suggestion & Feedback" };

export default async function FeedbackPage({ params }: { params: Promise<{ edition: Edition }> }) {
  const { edition } = await params;
  const { lang } = await getSession(edition);
  const t = (en: string, np: string) => pickBilingual(en, np, lang);

  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-8 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand/10 text-brand dark:bg-brand/15">
          <svg aria-hidden viewBox="0 0 24 24" fill="none" className="h-7 w-7">
            <path
              d="M4 5h16v10.5H8.5L4 19V5Z"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path d="M8 9h8M8 12h5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </span>
        <h1 className="mt-4 text-2xl font-bold text-neutral-950 dark:text-white">
          {t('Suggestion & Feedback', 'सुझाव र प्रतिक्रिया')}
        </h1>
        <p className="mx-auto mt-1.5 max-w-sm text-sm text-neutral-800 dark:text-neutral-200">
          {t(
            "Spotted a bug, have a story tip, or an idea to make the site better? Tell us below.",
            'कुनै त्रुटि भेट्नुभयो, समाचारको जानकारी छ, वा साइट सुधार्ने विचार छ? तल बताउनुहोस्।',
          )}
        </p>
      </div>

      <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm shadow-neutral-200/60 dark:border-neutral-800 dark:bg-neutral-900 dark:shadow-none sm:p-8">
        <FeedbackForm lang={lang} action={submitFeedbackAction.bind(null, edition)} />
      </div>
    </div>
  );
}
