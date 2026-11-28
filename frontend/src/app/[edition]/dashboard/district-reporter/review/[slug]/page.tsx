import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ReviewArticle } from "@/components/dashboard/ReviewArticle";
import { ReviewDecisionButtons } from "@/components/dashboard/ReviewDecisionButtons";
import { getMe } from "@/features/accounts/api";
import { isReviewerLevel } from "@/features/accounts/types";
import { getWardLocation } from "@/features/locations/api";
import { reviewAndReturnAction } from "@/features/news/actions";
import { getNewsForEditing } from "@/features/news/api";
import { ApiError } from "@/lib/api-client";
import { editionHref, langForEdition, type Edition } from "@/lib/edition";
import { formatWardLocation, newsStatusLabel, pickBilingual } from "@/lib/format";
import { safely } from "@/lib/safe";
import { getStaffSession } from "@/lib/session";

export async function generateMetadata({ params }: { params: Promise<{ edition: Edition }> }) {
  const { edition } = await params;
  return { title: pickBilingual("Review article", "समाचार समीक्षा", langForEdition(edition)) };
}

/** A reviewer reads a submission from their queue in full, then approves
 * (publishes) or rejects it. Django still decides whether it is theirs to
 * review (backend/news/selectors.py::review_queue). */
export default async function ReviewArticlePage({ params }: { params: Promise<{ edition: Edition; slug: string }> }) {
  const { edition, slug } = await params;
  const queueHref = editionHref(edition, "/dashboard/district-reporter");
  const lang = langForEdition(edition);
  const t = (en: string, np: string) => pickBilingual(en, np, lang);
  const session = await getStaffSession(edition);
  if (!session.accessToken) return null;

  const me = await getMe(session.accessToken);
  if (!isReviewerLevel(me.reporter_profile?.level) && me.role.name !== "superadmin") {
    redirect(editionHref(edition, "/dashboard/reporter"));
  }

  let article;
  try {
    article = await getNewsForEditing(slug, edition, session.accessToken);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
  const wardLocation = article.ward ? await safely(getWardLocation(article.ward), null) : null;

  return (
    <div className="flex w-full flex-col gap-6">
      <Link href={queueHref} className="text-sm font-medium text-brand hover:underline">
        ← {t("Back to review queue", "समीक्षा सूचीमा फर्कनुहोस्")}
      </Link>

      <ReviewArticle
        article={article}
        edition={edition}
        wardLabel={wardLocation ? formatWardLocation(wardLocation, lang) : undefined}
        lang={lang}
      />

      {article.status === "pending_review" || article.details_status === "pending_review" ? (
        <section className="flex flex-col gap-2 rounded-xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-900">
          <h2 className="font-semibold text-neutral-950 dark:text-white">{t("Your decision", "तपाईंको निर्णय")}</h2>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            {article.details_status === "pending_review"
              ? t(
                  "The headline is already live. Approving publishes these details — the story then appears in its category, and readers who followed it can read it in full. Rejecting keeps only the headline up and sends the details back to the reporter.",
                  "शीर्षक प्रकाशित भइसकेको छ। स्वीकृत गर्दा यो विवरण प्रकाशित हुन्छ — त्यसपछि समाचार आफ्नो विधामा देखिन्छ, र फलो गर्ने पाठकले पूरा पढ्न सक्छन्। अस्वीकार गर्दा शीर्षक मात्र रहन्छ र विवरण रिपोर्टरलाई फिर्ता जान्छ।",
                )
              : t(
                  "Publishing makes it appear on the home page and its category page straight away.",
                  "प्रकाशित गर्नेबित्तिकै यो गृहपृष्ठ र आफ्नो विधाको पृष्ठमा देखिन्छ।",
                )}
          </p>
          <ReviewDecisionButtons
            lang={lang}
            approveLabel={t("Approve & publish", "स्वीकृत गरी प्रकाशित गर्नुहोस्")}
            approveAction={reviewAndReturnAction.bind(null, queueHref, edition, slug, "approved")}
            rejectAction={reviewAndReturnAction.bind(null, queueHref, edition, slug, "rejected")}
          />
        </section>
      ) : (
        <p className="text-sm text-neutral-500 dark:text-neutral-400">
          {t(
            `This article isn't waiting for review — it is ${newsStatusLabel(article.status).toLowerCase()}.`,
            `यो समाचार समीक्षाको पर्खाइमा छैन — यसको स्थिति: ${newsStatusLabel(article.status, lang)}।`,
          )}
        </p>
      )}
    </div>
  );
}
