import { notFound } from "next/navigation";
import Image from "next/image";
import { getMediaDetail } from "@/features/media/api";
import { ApiError } from "@/lib/api-client";
import { formatDuration, formatRelativeTime, pickBilingual } from "@/lib/format";
import type { Edition } from "@/lib/edition";
import { getSession } from "@/lib/session";
import type { Metadata } from "next";

async function loadMedia(id: number, edition: Edition) {
  try {
    return await getMediaDetail(id, edition);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ edition: Edition; id: string }> }): Promise<Metadata> {
  const { edition, id } = await params;
  const media = await loadMedia(Number(id), edition);
  return { title: media.title };
}

export default async function MediaDetailPage({ params }: { params: Promise<{ edition: Edition; id: string }> }) {
  const { edition, id } = await params;
  const [media, session] = await Promise.all([loadMedia(Number(id), edition), getSession(edition)]);

  return (
    <article>
      <p className="text-xs font-medium uppercase tracking-wide text-indigo-600">{media.type}</p>
      <h1 className="mt-1 text-2xl font-bold">{pickBilingual(media.title, media.title_np, session.lang)}</h1>
      <p className="mt-1 text-sm text-neutral-500">
        {formatRelativeTime(media.published_at, session.lang)} · {formatDuration(media.duration)}
      </p>

      {media.thumbnail && (
        <div className="relative mt-4 aspect-video w-full overflow-hidden rounded-lg bg-neutral-100">
          <Image src={media.thumbnail} alt={media.title} fill sizes="768px" className="object-cover" />
        </div>
      )}

      {media.stream_url ? (
        <audio controls src={media.stream_url} className="mt-4 w-full">
          Your browser does not support the audio element.
        </audio>
      ) : media.file_url ? (
        <audio controls src={media.file_url} className="mt-4 w-full">
          Your browser does not support the audio element.
        </audio>
      ) : null}
    </article>
  );
}
