import { notFound, redirect } from "next/navigation";
import { NewsForm } from "@/components/dashboard/NewsForm";
import { getMe } from "@/features/accounts/api";
import { canPublishDirectly } from "@/features/accounts/types";
import { updateNewsAction } from "@/features/news/actions";
import { getCategories, getNewsForEditing } from "@/features/news/api";
import { getWardLocation, listProvinces } from "@/features/locations/api";
import { ApiError } from "@/lib/api-client";
import { editionHref, langForEdition, type Edition } from "@/lib/edition";
import { formatWardLocation, pickBilingual } from "@/lib/format";
import { safely } from "@/lib/safe";
import { getStaffSession } from "@/lib/session";

export async function generateMetadata({ params }: { params: Promise<{ edition: Edition }> }) {
  const { edition } = await params;
  return { title: pickBilingual("Edit article", "समाचार सम्पादन", langForEdition(edition)) };
}

export default async function EditArticlePage({ params }: { params: Promise<{ edition: Edition; slug: string }> }) {
  const { edition, slug } = await params;
  const href = (path: string) => editionHref(edition, path);
  const lang = langForEdition(edition);
  const t = (en: string, np: string) => pickBilingual(en, np, lang);
  // Role guard already happened in the shared dashboard layout; this page
  // still needs its own ownership check below (ownership isn't a layout-level concern).
  const session = await getStaffSession(edition);
  if (!session.accessToken) return null;

  const me = await getMe(session.accessToken);

  let article;
  try {
    article = await getNewsForEditing(slug, edition, session.accessToken);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }

  if (article.author.id !== me.id && me.role.name !== "superadmin") redirect(href("/dashboard/reporter"));

  const [categories, provinces, wardLocation] = await Promise.all([
    safely(getCategories(edition), []),
    safely(listProvinces(), { count: 0, next: null, previous: null, results: [] }),
    article.ward ? safely(getWardLocation(article.ward), null) : null,
  ]);
  const action = updateNewsAction.bind(null, edition, slug);
  // A breaking headline published before its details — "Write details" on the dashboard.
  const needsDetails = article.is_breaking && !(article.body.trim() || article.body_np.trim());
  const canPublish = canPublishDirectly(me.role.name, me.reporter_profile?.level);
  // A sentence subject; NewsForm adds the verb (Nepali: "…ले").
  const reviewedBy =
    me.reporter_profile?.level === 'ward'
      ? t('The district reporter of your own district (or the superadmin)', 'तपाईंकै जिल्लाका जिल्ला रिपोर्टर वा सुपरएडमिन')
      : t('The superadmin', 'सुपरएडमिन');

  return (
    <div>
      <h2 className="mb-4 text-lg font-bold text-neutral-950 dark:text-white">
        {needsDetails ? t("Write breaking news details", "ताजा खबरको विवरण लेख्नुहोस्") : t("Edit article", "समाचार सम्पादन")}
      </h2>

      {needsDetails && (
        <div className="mb-4 rounded-md border border-brand/30 bg-brand/5 p-4 text-sm text-neutral-700 dark:text-neutral-200">
          {canPublish
            ? t(
                "The headline is already live. Write the full details below and save — the story then appears in its category, and readers who followed it can read the full story straight away.",
                "शीर्षक प्रकाशित भइसकेको छ। तल पूरा विवरण लेखेर सुरक्षित गर्नुहोस् — त्यसपछि समाचार आफ्नो विधामा देखिन्छ, र फलो गर्ने पाठकले तुरुन्तै पूरा समाचार पढ्न सक्छन्।",
              )
            : t(
                `The headline is already live. Write the full details below and save — ${reviewedBy.charAt(0).toLowerCase()}${reviewedBy.slice(1)} reviews them first; once approved the story appears in its category and readers who followed it can read the full story.`,
                `शीर्षक प्रकाशित भइसकेको छ। तल पूरा विवरण लेखेर सुरक्षित गर्नुहोस् — पहिले ${reviewedBy}ले समीक्षा गर्नुहुन्छ; स्वीकृत भएपछि समाचार आफ्नो विधामा देखिन्छ र फलो गर्ने पाठकले पूरा समाचार पढ्न सक्छन्।`,
              )}
        </div>
      )}

      {article.details_status === "pending_review" && (
        <div className="mb-4 rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
          {t(
            "Your details are waiting for review — the headline stays live meanwhile. Saving again replaces what was submitted.",
            "तपाईंको विवरण समीक्षाको पर्खाइमा छ — त्यतिन्जेल शीर्षक प्रकाशित नै रहन्छ। फेरि सुरक्षित गर्दा पठाइएको विवरण बदलिन्छ।",
          )}
        </div>
      )}

      {article.details_status === "rejected" && (
        <div className="mb-4 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200">
          <p className="font-semibold">
            {t(
              `Details rejected${article.reviewed_by ? ` by ${article.reviewed_by.full_name}` : ""} — rewrite them and save to submit them again.`,
              `${article.reviewed_by ? `${article.reviewed_by.full_name}ले ` : ""}विवरण अस्वीकृत गर्नुभयो — फेरि लेखेर सुरक्षित गरी पुनः पठाउनुहोस्।`,
            )}
          </p>
          {article.review_note && <p className="mt-1 whitespace-pre-line">{article.review_note}</p>}
        </div>
      )}

      {article.status === "rejected" && (
        <div className="mb-4 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200">
          <p className="font-semibold">
            {t(
              `Rejected${article.reviewed_by ? ` by ${article.reviewed_by.full_name}` : ""} — edit it and submit it for review again.`,
              `${article.reviewed_by ? `${article.reviewed_by.full_name}ले ` : ""}अस्वीकृत गर्नुभयो — सम्पादन गरी फेरि समीक्षाका लागि पठाउनुहोस्।`,
            )}
          </p>
          {article.review_note && <p className="mt-1 whitespace-pre-line">{article.review_note}</p>}
        </div>
      )}

      <NewsForm
        action={action}
        categories={categories}
        provinces={provinces.results}
        article={article}
        wardLabel={wardLocation ? formatWardLocation(wardLocation, lang) : undefined}
        canPublish={canPublish}
        reviewedBy={reviewedBy}
        edition={edition}
      />
    </div>
  );
}
