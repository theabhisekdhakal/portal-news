import Image from "next/image";
import Link from "next/link";
import { PhotoComments } from "@/components/media/PhotoComments";
import { PhotoOfTheDayCard } from "@/components/media/PhotoOfTheDayCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { getPhotoComments, getPhotoOfTheDay, getPhotoOfTheDayArchive } from "@/features/media/api";
import type { PhotoComment, PhotoOfTheDay } from "@/features/media/types";
import { formatCount, formatShortDateTime, pickBilingual } from "@/lib/format";
import { editionHref, type Edition } from "@/lib/edition";
import { safely } from "@/lib/safe";
import { getSession } from "@/lib/session";
import type { Paginated } from "@/types/api";

const EMPTY_ARCHIVE: Paginated<PhotoOfTheDay> = { count: 0, next: null, previous: null, results: [] };

export const metadata = { title: "Photo of the Day" };

export default async function PhotoOfTheDayPage({
  params,
  searchParams,
}: {
  params: Promise<{ edition: Edition }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { edition } = await params;
  const { page: pageParam } = await searchParams;
  const page = Number(pageParam ?? 1);
  const session = await getSession(edition);
  const lang = session.lang;

  const [today, archive] = await Promise.all([
    page === 1 ? safely(getPhotoOfTheDay(edition, session.accessToken), null) : Promise.resolve(null),
    safely(getPhotoOfTheDayArchive({ edition, page }), EMPTY_ARCHIVE),
  ]);
  const comments = today ? await safely(getPhotoComments(today.id), [] as PhotoComment[]) : [];
  // Page 1's first archive entry is the photo already shown large above.
  const pastPhotos = today ? archive.results.filter((photo) => photo.id !== today.id) : archive.results;

  return (
    <div>
      <PageHeader icon="📷" title={pickBilingual("Photo of the Day", "आजको तस्बिर", lang)} />

      {!today && pastPhotos.length === 0 ? (
        <EmptyState title={pickBilingual("No photo of the day yet", "अहिलेसम्म कुनै तस्बिर छैन", lang)} />
      ) : (
        <>
          {today && (
            <>
              <PhotoOfTheDayCard photo={today} lang={lang} edition={edition} isAuthenticated={session.isAuthenticated} />
              <PhotoComments
                photoId={today.id}
                comments={comments}
                lang={lang}
                edition={edition}
                isAuthenticated={session.isAuthenticated}
              />
            </>
          )}

          {pastPhotos.length > 0 && (
            <section className="mt-12">
              <h2 className="mb-4 border-b-2 border-brand pb-1.5 text-xl font-extrabold tracking-wide text-neutral-900 uppercase">
                {pickBilingual("Previous photos", "अघिल्ला तस्बिरहरू", lang)}
              </h2>
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3">
                {pastPhotos.map((photo) => {
                  const location = pickBilingual(photo.location, photo.location_np, lang);
                  return (
                    <Link key={photo.id} href={editionHref(edition, `/photo-of-the-day/${photo.id}`)} className="group block">
                      <div className="relative aspect-4/3 w-full overflow-hidden rounded-lg bg-neutral-100">
                        <Image
                          src={photo.image}
                          alt={location}
                          fill
                          sizes="(min-width: 768px) 33vw, 100vw"
                          className="object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-2 text-sm text-neutral-600">
                        <span className="truncate font-medium text-neutral-900">📍 {location}</span>
                        <span className="shrink-0">
                          ♥ {formatCount(photo.like_count, lang)} · 💬 {formatCount(photo.comment_count, lang)}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-500">{formatShortDateTime(photo.published_at, lang)}</p>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          <Pagination
            basePath={editionHref(edition, "/photo-of-the-day")}
            page={page}
            hasNext={Boolean(archive.next)}
            hasPrevious={Boolean(archive.previous)}
          />
        </>
      )}
    </div>
  );
}
