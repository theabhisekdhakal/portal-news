import { NewsCard } from "@/components/news/NewsCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { getNewsFeed } from "@/features/news/api";
import { rankByViews } from "@/features/news/client-ranking";
import { pickBilingual } from "@/lib/format";
import type { Edition } from "@/lib/edition";
import { safely } from "@/lib/safe";
import { getSession } from "@/lib/session";

export const metadata = { title: "Trending" };

export default async function TrendingPage({ params }: { params: Promise<{ edition: Edition }> }) {
  const { edition } = await params;
  const session = await getSession(edition);

  const feed = await safely(
    getNewsFeed({ edition, ward: session.wardId, page_size: 20, accessToken: session.accessToken }),
    { count: 0, next: null, previous: null, results: [] },
  );
  const ranked = rankByViews(feed.results);

  return (
    <div>
      <div className="mb-4 border-b-2 border-brand pb-1.5">
        <h1 className="text-lg font-bold tracking-wide text-neutral-900 uppercase">
          🔥 {pickBilingual('Trending now', 'ट्रेन्डिङ', session.lang)}
        </h1>
        <p className="mt-1 text-sm font-normal normal-case text-neutral-500">
          {pickBilingual('The most-read stories right now.', 'अहिले सबैभन्दा धेरै पढिएका समाचारहरू।', session.lang)}
        </p>
      </div>

      {ranked.length === 0 ? (
        <EmptyState title="Nothing trending yet" />
      ) : (
        <div>
          {ranked.map((article, i) => (
            <div key={article.id} className="flex items-start gap-3">
              <span className="mt-4 w-6 shrink-0 text-center text-xl font-extrabold text-neutral-300">{i + 1}</span>
              <div className="flex-1">
                <NewsCard article={article} lang={session.lang} edition={edition} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
