import { NewsForm } from "@/components/dashboard/NewsForm";
import { getMe } from "@/features/accounts/api";
import { canPublishDirectly } from "@/features/accounts/types";
import { createNewsAction } from "@/features/news/actions";
import { getCategories } from "@/features/news/api";
import { listProvinces } from "@/features/locations/api";
import { langForEdition, type Edition } from "@/lib/edition";
import { pickBilingual } from "@/lib/format";
import { safely } from "@/lib/safe";
import { getStaffSession } from "@/lib/session";

export async function generateMetadata({ params }: { params: Promise<{ edition: Edition }> }) {
  const { edition } = await params;
  return { title: pickBilingual("New article", "नयाँ समाचार", langForEdition(edition)) };
}

export default async function NewArticlePage({ params }: { params: Promise<{ edition: Edition }> }) {
  const { edition } = await params;
  const t = (en: string, np: string) => pickBilingual(en, np, langForEdition(edition));
  // Guard already happened in the shared dashboard layout.
  const session = await getStaffSession(edition);
  if (!session.accessToken) return null;

  const me = await getMe(session.accessToken);
  const categories = await safely(getCategories(edition), []);
  const provinces = await safely(listProvinces(), { count: 0, next: null, previous: null, results: [] });
  const canPublish = canPublishDirectly(me.role.name, me.reporter_profile?.level);
  // A sentence subject; NewsForm adds the verb (Nepali: "…ले").
  const reviewedBy =
    me.reporter_profile?.level === 'ward'
      ? t('The district reporter of your own district (or the superadmin)', 'तपाईंकै जिल्लाका जिल्ला रिपोर्टर वा सुपरएडमिन')
      : t('The superadmin', 'सुपरएडमिन');
  const action = createNewsAction.bind(null, edition);

  return (
    <div>
      <h2 className="mb-4 text-lg font-bold text-neutral-950 dark:text-white">{t("New article", "नयाँ समाचार")}</h2>
      <NewsForm
        action={action}
        categories={categories}
        provinces={provinces.results}
        canPublish={canPublish}
        reviewedBy={reviewedBy}
        edition={edition}
      />
    </div>
  );
}
