import type { ReporterLevel } from '@/features/accounts/types';
import { reporterLevelLabel, type Lang } from '@/lib/format';

// Same palette as news/ScopeBadge, so a level matches the scope it reports on.
const STYLES: Record<ReporterLevel, string> = {
  ward: 'bg-emerald-100 text-emerald-800',
  district: 'bg-teal-100 text-teal-800',
  national: 'bg-indigo-100 text-indigo-800',
  international: 'bg-slate-200 text-slate-800',
};

export function ReporterLevelBadge({ level, lang = 'en' }: { level: ReporterLevel | undefined; lang?: Lang }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${STYLES[level ?? 'ward']}`}>
      {reporterLevelLabel(level, lang)}
    </span>
  );
}
