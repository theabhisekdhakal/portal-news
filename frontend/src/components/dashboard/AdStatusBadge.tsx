import type { AdDisplayStatus } from '@/features/ads/types';

/** Running first, then what will run, then what won't — the Ad slots table's
 * order and the filter chips' order. */
export const AD_STATUS_ORDER: AdDisplayStatus[] = ['running', 'scheduled', 'paused', 'ended'];

export const AD_STATUS_LABEL: Record<AdDisplayStatus, string> = {
  running: 'Running',
  scheduled: 'Scheduled',
  paused: 'Paused',
  ended: 'Ended',
};

/** Badge colours, and the matching bar fill for the analytics breakdown. */
const BADGE: Record<AdDisplayStatus, string> = {
  running: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  scheduled: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300',
  paused: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  ended: 'bg-neutral-200 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400',
};

export const AD_STATUS_BAR: Record<AdDisplayStatus, string> = {
  running: 'bg-emerald-500',
  scheduled: 'bg-sky-500',
  paused: 'bg-amber-400',
  ended: 'bg-neutral-400',
};

/** `status` is the API's `display_status` — computed by Django with the same
 * rule that decides what the public site shows (backend/ads/models.py). */
export function AdStatusBadge({ status }: { status: AdDisplayStatus }) {
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${BADGE[status]}`}>{AD_STATUS_LABEL[status]}</span>;
}
