import Image from "next/image";
import { PhotoOfTheDayForm } from "@/components/dashboard/PhotoOfTheDayForm";
import { EmptyState } from "@/components/ui/EmptyState";
import { listAllPhotosOfTheDay } from "@/features/media/api";
import { deletePhotoOfTheDayAction } from "@/features/media/actions";
import { fromApiEdition } from "@/lib/edition";
import { formatShortDateTime } from "@/lib/format";
import { getSession } from "@/lib/session";

export const metadata = { title: "Photo of the Day" };

export default async function PhotoOfTheDayAdminPage() {
  const session = await getSession("admin");
  if (!session.accessToken) return null;
  const photos = await listAllPhotosOfTheDay(session.accessToken);
  const now = new Date().toISOString();

  return (
    <div>
      <h1 className="mb-4 text-xl font-bold text-neutral-950 dark:text-white">Photo of the Day</h1>

      <div className="mb-8">
        <PhotoOfTheDayForm />
      </div>

      {photos.results.length === 0 ? (
        <EmptyState title="No photos yet" />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-left text-xs font-semibold tracking-wide text-neutral-500 uppercase dark:border-neutral-800">
                <th className="px-4 py-3">Photo</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">Edition</th>
                <th className="px-4 py-3">Published</th>
                <th className="px-4 py-3">Likes / comments</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-900">
              {photos.results.map((photo) => (
                <tr key={photo.id}>
                  <td className="px-4 py-3">
                    <div className="relative h-12 w-16 overflow-hidden rounded bg-neutral-100">
                      <Image src={photo.image} alt={photo.location} fill sizes="64px" className="object-cover" />
                    </div>
                  </td>
                  <td className="px-4 py-3 font-medium text-neutral-900">
                    {photo.location}
                    {photo.location_np && <span className="block text-xs text-neutral-400">{photo.location_np}</span>}
                  </td>
                  <td className="px-4 py-3 text-neutral-500 uppercase">{fromApiEdition(photo.edition)}</td>
                  <td className="px-4 py-3 text-neutral-500">
                    {formatShortDateTime(photo.published_at)}
                    {new Date(photo.published_at).toISOString() > now && (
                      <span className="block text-xs font-medium text-amber-600">Scheduled</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-neutral-500">
                    {photo.like_count.toLocaleString()} / {photo.comment_count.toLocaleString()}
                  </td>
                  <td className="px-4 py-3">
                    <form action={deletePhotoOfTheDayAction.bind(null, photo.id)}>
                      <button type="submit" className="text-sm font-medium text-red-600 hover:underline">
                        Delete
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
