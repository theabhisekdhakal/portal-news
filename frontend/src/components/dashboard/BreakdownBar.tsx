/** One row of a proportional breakdown list (dataviz skill: a magnitude
 * comparison across a handful of categories, direct-labeled so no legend is
 * needed — each row already names and counts itself). Thin (10px), rounded
 * data-ends, a lighter same-surface track, value at the tip — see
 * references/marks-and-anatomy.md. The label/value stay in text tokens; only
 * the fill carries the category's color, reusing the same colors
 * StatusBadge/UserRow already use for that same category elsewhere in the
 * dashboard, so a status reads the same color everywhere it appears. */
export function BreakdownBar({
  label,
  value,
  total,
  colorClass,
}: {
  label: string;
  value: number;
  total: number;
  colorClass: string;
}) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;

  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="w-32 shrink-0 truncate text-neutral-600 dark:text-neutral-400">{label}</span>
      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-900">
        <div className={`h-full rounded-full ${colorClass}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="w-10 shrink-0 text-right font-medium tabular-nums text-neutral-700 dark:text-neutral-300">{value}</span>
    </div>
  );
}
