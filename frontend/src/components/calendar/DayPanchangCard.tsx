import { formatNepaliDuration, formatPatroTime, NEPALI_WEEKDAYS } from '@/lib/format';
import type { DayPanchangDetail, PhalaSlot, TimedElement } from '@/types/day-panchang';

const ORDINALS = ['प्रथम', 'द्वितीय', 'तृतीय', 'चतुर्थ', 'पञ्चम', 'षष्ठम', 'सप्तम', 'अष्टम'];

// शुभ/अमृत/लाभ read as favourable, रोग/काल/उद्वेग as unfavourable; चर is neutral.
const GOOD = new Set(['शुभ', 'अमृत', 'लाभ']);
const BAD = new Set(['काल', 'रोग', 'उद्वेग']);
const phalaBadge = (name: string) =>
  GOOD.has(name)
    ? 'bg-green-50 text-green-700 ring-green-600/20 dark:bg-green-950 dark:text-green-400 dark:ring-green-400/30'
    : BAD.has(name)
      ? 'bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-950 dark:text-red-400 dark:ring-red-400/30'
      : 'bg-neutral-100 text-neutral-700 ring-neutral-500/20 dark:bg-neutral-800 dark:text-neutral-300 dark:ring-neutral-400/30';

// A tithi ending after midnight ends on the next weekday, as a printed patro shows it.
const endWeekday = (endsAtMin: number, weekday: number) => NEPALI_WEEKDAYS[(weekday + (endsAtMin >= 1440 ? 1 : 0)) % 7];

const card = 'rounded-xl border border-neutral-200 bg-white shadow-sm dark:border-neutral-800 dark:bg-neutral-950';

function Tile({ label, icon, children, note }: { label: string; icon?: string; children: React.ReactNode; note?: React.ReactNode }) {
  return (
    <div className="rounded-lg bg-neutral-50 p-3 dark:bg-neutral-900">
      <dt className="flex items-center gap-1.5 text-xs font-semibold text-neutral-500 dark:text-neutral-400">
        {icon && <span aria-hidden>{icon}</span>}
        {label}
      </dt>
      <dd className="mt-1 font-semibold text-neutral-900 dark:text-neutral-100">{children}</dd>
      {note && <dd className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">{note}</dd>}
    </div>
  );
}

const untilNote = (e: TimedElement) => (e.endsAtMin !== null ? `${formatPatroTime(e.endsAtMin)} सम्म` : undefined);

/** Right-hand "पञ्चाङ्ग" card of /calendar/[bsDate]: tithi up top, then sun times and the
 * नक्षत्र / योग / करण tiles. Nepali only — none of it has an English form. */
export function DayPanchangSummary({ panchang }: { panchang: DayPanchangDetail }) {
  const { tithi, nakshatra, yoga, karana } = panchang;
  return (
    <section aria-labelledby="panchang-heading" className={card}>
      <div className="border-b border-neutral-200 p-4 dark:border-neutral-800">
        <h2 id="panchang-heading" className="text-sm font-bold tracking-wide text-neutral-500 uppercase dark:text-neutral-400">
          पञ्चाङ्ग
        </h2>
        <p className="mt-1 flex items-center gap-2 text-2xl font-bold text-neutral-950 dark:text-white">
          {panchang.moon && <span aria-hidden>{panchang.moon === 'पूर्णिमा' ? '🌕' : '🌑'}</span>}
          {tithi.name}
          <span className="rounded-full bg-brand/10 px-2.5 py-0.5 text-sm font-semibold text-brand">{panchang.paksha} पक्ष</span>
        </p>
        {tithi.endsAtMin !== null && (
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            तिथि समाप्ति: {formatPatroTime(tithi.endsAtMin)} · {endWeekday(tithi.endsAtMin, panchang.weekday)}
          </p>
        )}
      </div>

      <dl className="grid grid-cols-2 gap-2 p-4">
        <Tile label="सूर्योदय" icon="🌅">
          {formatPatroTime(panchang.sunrise)}
        </Tile>
        <Tile label="सूर्यास्त" icon="🌇">
          {formatPatroTime(panchang.sunset)}
        </Tile>
        <div className="col-span-2">
          <Tile label="दिनको उज्यालो" icon="☀️">
            {formatNepaliDuration(panchang.daylightMin)}
          </Tile>
        </div>
        <Tile label="नक्षत्र" note={untilNote(nakshatra)}>
          {nakshatra.name}
        </Tile>
        <Tile label="योग" note={untilNote(yoga)}>
          {yoga.name}
        </Tile>
        <div className="col-span-2">
          <Tile label="करण">{karana.name === 'विष्टि' ? 'विष्टि/भद्रा' : karana.name}</Tile>
        </div>
      </dl>

      <p className="border-t border-neutral-200 px-4 py-3 text-xs text-neutral-500 dark:border-neutral-800 dark:text-neutral-400">
        समय काठमाडौंको लागि गणना गरिएको हो; नेपाल पञ्चाङ्ग निर्णायक समितिको पञ्चाङ्गसँग केही मिनेटको फरक हुन सक्छ।
      </p>
    </section>
  );
}

function PhalaTable({ title, icon, slots }: { title: string; icon: string; slots: PhalaSlot[] }) {
  return (
    <section className={`${card} overflow-hidden`}>
      <h3 className="flex items-center gap-2 border-b border-neutral-200 px-4 py-3 text-lg font-bold dark:border-neutral-800">
        <span aria-hidden>{icon}</span>
        {title}
      </h3>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[19rem] text-left text-sm">
          <thead className="text-xs text-neutral-500 dark:text-neutral-400">
            <tr>
              <th className="px-4 py-2 font-semibold">खण्ड</th>
              <th className="px-2 py-2 font-semibold">देखि</th>
              <th className="px-2 py-2 font-semibold">सम्म</th>
              <th className="px-4 py-2 text-right font-semibold">फल</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100 dark:divide-neutral-900">
            {slots.map((slot, i) => (
              <tr key={slot.start} className="odd:bg-neutral-50/60 dark:odd:bg-neutral-900/40">
                <td className="px-4 py-2 text-neutral-600 dark:text-neutral-400">{ORDINALS[i]}</td>
                <td className="px-2 py-2 whitespace-nowrap tabular-nums">{formatPatroTime(slot.start)}</td>
                <td className="px-2 py-2 whitespace-nowrap tabular-nums">{formatPatroTime(slot.end)}</td>
                <td className="px-4 py-2 text-right">
                  <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${phalaBadge(slot.name)}`}>
                    {slot.name}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** दिन फल and रात्रि फल side by side (stacked on small screens). */
export function DayPhalaTables({ panchang }: { panchang: DayPanchangDetail }) {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <PhalaTable title="दिन फल" icon="☀️" slots={panchang.dayPhala} />
      <PhalaTable title="रात्रि फल" icon="🌙" slots={panchang.nightPhala} />
    </div>
  );
}
