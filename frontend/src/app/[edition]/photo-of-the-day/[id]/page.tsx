import { notFound } from "next/navigation";
import { PhotoComments } from "@/components/media/PhotoComments";
import { PhotoOfTheDayCard } from "@/components/media/PhotoOfTheDayCard";
import { getPhotoById, getPhotoComments } from "@/features/media/api";
import type { PhotoComment } from "@/features/media/types";
import type { Edition } from "@/lib/edition";
import { safely } from "@/lib/safe";
import { getSession } from "@/lib/session";

export const metadata = { title: "Photo of the Day" };

/** One photo with its likes and comments — where the home/calendar/rashifal
 * section and the archive grid link to. */
export default async function PhotoPage({ params }: { params: Promise<{ edition: Edition; id: string }> }) {
  const { edition, id: idParam } = await params;
  const id = Number(idParam);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const session = await getSession(edition);
  const [photo, comments] = await Promise.all([
    getPhotoById(id, edition, session.accessToken),
    safely(getPhotoComments(id), [] as PhotoComment[]),
  ]);
  if (!photo) notFound();

  return (
    <div className="mx-auto max-w-5xl">
      <PhotoOfTheDayCard photo={photo} lang={session.lang} edition={edition} isAuthenticated={session.isAuthenticated} />
      <PhotoComments
        photoId={photo.id}
        comments={comments}
        lang={session.lang}
        edition={edition}
        isAuthenticated={session.isAuthenticated}
      />
    </div>
  );
}
