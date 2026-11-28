import { NewsCard } from "@/components/news/NewsCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { getNewsFeed } from "@/features/news/api";
import { pickOnePerCategory } from "@/features/news/client-ranking";
import { pickBilingual } from "@/lib/format";
import type { Edition } from "@/lib/edition";
import { safely } from "@/lib/safe";
import { getSession } from "@/lib/session";

export const metadata = { title: "Recommended" };

export default async function RecommendedPage({ params }: { params: Promise<{ edition: Edition }> }) {
  const { edition } = await params;
  const session = await getSession(edition);

  const feed = await safely(
    getNewsFeed({ edition, ward: session.wardId, page_size: 30, accessToken: session.accessToken }),
    { count: 0, next: null, previous: null, results: [] },
  );
  const recommended = pickOnePerCategory(feed.results);

  return (
    <div>
      <div className="mb-4 border-b-2 border-brand pb-1.5">
        <h1 className="text-lg font-bold tracking-wide text-neutral-900 uppercase">
          ✨ {pickBilingual('Recommended for you', 'तपाईंको लागि सिफारिस', session.lang)}
        </h1>
        <p className="mt-1 text-sm font-normal normal-case text-neutral-500">
          {pickBilingual(
            "A top pick from each section — personalized picks are coming soon.",
            'हरेक विभागबाट एउटा उत्कृष्ट समाचार — व्यक्तिगत सिफारिसहरू चाँडै आउँदैछन्।',
            session.lang,
          )}
        </p>
      </div>

      {recommended.length === 0 ? (
        <EmptyState title="No recommendations yet" />
      ) : (
        <div>
          {recommended.map((article) => (
            <NewsCard key={article.id} article={article} lang={session.lang} edition={edition} />
          ))}
        </div>
      )}
    </div>
  );
}
