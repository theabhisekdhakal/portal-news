import { MediaCard } from "@/components/media/MediaCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { getMediaList } from "@/features/media/api";
import type { MediaType } from "@/features/media/types";
import { editionHref, type Edition } from "@/lib/edition";
import { safely } from "@/lib/safe";

const TYPES: { value: MediaType | undefined; label: string }[] = [
  { value: undefined, label: "All" },
  { value: "podcast", label: "Podcasts" },
  { value: "radio", label: "Radio" },
  { value: "tv", label: "TV" },
  { value: "video", label: "Video" },
];

export const metadata = { title: "Media" };

export default async function MediaPage({
  params,
  searchParams,
}: {
  params: Promise<{ edition: Edition }>;
  searchParams: Promise<{ type?: MediaType }>;
}) {
  const { edition } = await params;
  const { type } = await searchParams;
  const media = await safely(getMediaList({ edition, type }), { count: 0, next: null, previous: null, results: [] });

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">Media</h1>
      <div className="mb-6 flex flex-wrap gap-2 text-sm">
        {TYPES.map((option) => (
          <a
            key={option.label}
            href={option.value ? editionHref(edition, `/media?type=${option.value}`) : editionHref(edition, "/media")}
            className={`rounded-full px-3 py-2 ${
              type === option.value ? "bg-indigo-600 text-white" : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
            }`}
          >
            {option.label}
          </a>
        ))}
      </div>

      {media.results.length === 0 ? (
        <EmptyState title="No media published yet" />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
          {media.results.map((item) => (
            <MediaCard key={item.id} item={item} edition={edition} />
          ))}
        </div>
      )}
    </div>
  );
}
