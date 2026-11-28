import Image from 'next/image';
import Link from 'next/link';
import type { MediaListItem } from '@/features/media/types';
import { formatDuration, formatRelativeTime, pickBilingual, type Lang } from '@/lib/format';
import { editionHref, type Edition } from '@/lib/edition';

const TYPE_LABELS: Record<MediaListItem['type'], string> = {
  podcast: 'Podcast',
  radio: 'Radio',
  tv: 'TV',
  video: 'Video',
};

export function MediaCard({ item, lang = 'en', edition }: { item: MediaListItem; lang?: Lang; edition: Edition }) {
  const title = pickBilingual(item.title, item.title_np, lang);

  return (
    <Link
      href={editionHref(edition, `/media/${item.id}`)}
      className="flex h-full flex-col overflow-hidden rounded-lg border border-neutral-200 bg-white transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md active:scale-95 active:shadow-sm"
    >
      <div className="relative aspect-video w-full shrink-0 bg-neutral-100">
        {item.thumbnail ? (
          <Image src={item.thumbnail} alt={title} fill sizes="320px" className="object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs text-neutral-400">
            {TYPE_LABELS[item.type]}
          </div>
        )}
        <span className="absolute bottom-1 right-1 rounded bg-black/70 px-1.5 py-0.5 text-xs text-white">
          {formatDuration(item.duration)}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-3">
        <p className="text-xs font-medium uppercase tracking-wide text-indigo-600">{TYPE_LABELS[item.type]}</p>
        <p className="mt-1 line-clamp-2 min-h-[3rem] text-base font-bold text-neutral-900">{title}</p>
        {/* "N minutes ago" can tick over between the server render and hydration when this card is inside the slider. */}
        <p suppressHydrationWarning className="mt-auto pt-1 text-xs text-neutral-500">
          {formatRelativeTime(item.published_at, lang)}
        </p>
      </div>
    </Link>
  );
}
