import Link from 'next/link';
import { deleteAdAction, toggleAdActiveAction } from '@/features/ads/actions';
import type { Advertisement } from '@/features/ads/types';
import { fromApiEdition } from '@/lib/edition';
import { AdStatusBadge } from './AdStatusBadge';

const BUTTON_CLASS = 'inline-block rounded-md border px-3 py-1.5 text-sm font-semibold whitespace-nowrap shadow-sm transition-colors';

export function AdRow({ ad }: { ad: Advertisement }) {
  const toggle = toggleAdActiveAction.bind(null, ad.id, !ad.is_active);
  const remove = deleteAdAction.bind(null, ad.id);

  return (
    <tr>
      <td className="px-4 py-3 font-medium text-neutral-900">{ad.advertiser}</td>
      <td className="px-4 py-3 text-neutral-500">
        {ad.slot}
        <span className="block text-xs text-neutral-400">{ad.width && ad.height ? `${ad.width}×${ad.height}px` : 'fills slot'}</span>
      </td>
      <td className="px-4 py-3 text-neutral-500 uppercase">{fromApiEdition(ad.edition)}</td>
      <td className="px-4 py-3 text-neutral-500">
        {ad.start_date} → {ad.end_date}
      </td>
      <td className="px-4 py-3 text-neutral-500">
        {ad.impressions.toLocaleString()} / {ad.clicks.toLocaleString()}
      </td>
      <td className="px-4 py-3">
        <AdStatusBadge status={ad.display_status} />
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-2">
          <Link
            href={`/dashboard/superadmin/ads/${ad.id}/edit`}
            className={`${BUTTON_CLASS} border-brand/30 bg-brand/5 text-brand hover:bg-brand/10`}
          >
            Edit
          </Link>
          <form action={toggle}>
            <button
              type="submit"
              className={`${BUTTON_CLASS} ${
                ad.is_active
                  ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                  : 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
              }`}
            >
              {ad.is_active ? 'Pause' : 'Activate'}
            </button>
          </form>
          <form action={remove}>
            <button
              type="submit"
              className={`${BUTTON_CLASS} border-red-300 bg-red-50 text-red-600 hover:bg-red-100 dark:border-red-800 dark:bg-red-950/30 dark:text-red-400 dark:hover:bg-red-950/50`}
            >
              Delete
            </button>
          </form>
        </div>
      </td>
    </tr>
  );
}
