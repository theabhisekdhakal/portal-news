import Link from 'next/link';

export function Pagination({
  basePath,
  page,
  hasNext,
  hasPrevious,
}: {
  basePath: string;
  page: number;
  hasNext: boolean;
  hasPrevious: boolean;
}) {
  if (!hasNext && !hasPrevious) return null;

  return (
    <nav className="mt-8 flex items-center justify-between border-t border-neutral-200 pt-6" aria-label="Pagination">
      {hasPrevious ? (
        <Link href={`${basePath}?page=${page - 1}`} className="rounded-md px-3 py-2 text-sm font-medium text-indigo-600 hover:bg-neutral-100 hover:underline">
          ← Previous
        </Link>
      ) : (
        <span />
      )}
      <span className="text-sm text-neutral-400">Page {page}</span>
      {hasNext ? (
        <Link href={`${basePath}?page=${page + 1}`} className="rounded-md px-3 py-2 text-sm font-medium text-indigo-600 hover:bg-neutral-100 hover:underline">
          Next →
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
