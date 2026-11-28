import type { ScopeLevel } from '@/features/news/types';
import { scopeLabel, type Lang } from '@/lib/format';

const STYLES: Record<ScopeLevel, string> = {
  ward: 'bg-emerald-100 text-emerald-800',
  district: 'bg-teal-100 text-teal-800',
  province: 'bg-sky-100 text-sky-800',
  national: 'bg-indigo-100 text-indigo-800',
  international: 'bg-slate-200 text-slate-800',
};

export function ScopeBadge({ scope, lang = 'en' }: { scope: ScopeLevel; lang?: Lang }) {
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${STYLES[scope]}`}>
      {scopeLabel(scope, lang)}
    </span>
  );
}
