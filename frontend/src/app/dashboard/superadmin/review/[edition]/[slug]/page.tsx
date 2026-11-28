import Link from "next/link";
import { notFound } from "next/navigation";
import { ReviewArticle } from "@/components/dashboard/ReviewArticle";
import { ReviewDecisionButtons } from "@/components/dashboard/ReviewDecisionButtons";
import { getWardLocation } from "@/features/locations/api";
import { reviewAndReturnAction } from "@/features/news/actions";
import { getNewsForEditing } from "@/features/news/api";
import { ApiError } from "@/lib/api-client";
import type { Edition } from "@/lib/edition";
import { formatWardLocation } from "@/lib/format";
import { safely } from "@/lib/safe";
import { getSession } from "@/lib/session";

export const metadata = { title: "Review article" };

const QUEUE_HREF = "/dashboard/superadmin/review";

/** The superadmin reads a submission in full, then approves (publishes) or
 * rejects it. It only reaches the home and category pages once approved. */
export default async function SuperadminReviewArticlePage({
  params,
}: {
  params: Promise<{ edition: Edition; slug: string }>;
}) {
  const { edition, slug } = await params;
  if (edition !== "en" && edition !== "np") notFound();
  const session = await getSession("admin");
  if (!session.accessToken) return null;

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
      <Link href={QUEUE_HREF} className="text-sm font-medium text-brand hover:underline">
        ← Back to review queue
      </Link>

      <ReviewArticle
        article={article}
        edition={edition}
        wardLabel={wardLocation ? formatWardLocation(wardLocation) : undefined}
      />

      {article.status === "pending_review" || article.details_status === "pending_review" ? (
        <section className="flex flex-col gap-2 rounded-xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-900">
          <h2 className="font-semibold text-neutral-950 dark:text-white">Your decision</h2>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            {article.details_status === "pending_review"
              ? "The headline is already live. Approving publishes these details — the story then appears in its category, and readers who followed it can read it in full. Rejecting keeps only the headline up and sends the details back to the reporter."
              : "Publishing makes it appear on the home page and its category page straight away."}
          </p>
          <ReviewDecisionButtons
            approveLabel="Approve & publish"
            approveAction={reviewAndReturnAction.bind(null, QUEUE_HREF, edition, slug, "approved")}
            rejectAction={reviewAndReturnAction.bind(null, QUEUE_HREF, edition, slug, "rejected")}
          />
        </section>
      ) : (
        <p className="text-sm text-neutral-500 dark:text-neutral-400">
          This article isn&apos;t waiting for review — it is {article.status.replace("_", " ")}.
        </p>
      )}
    </div>
  );
}
