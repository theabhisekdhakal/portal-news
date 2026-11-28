/** The feed's ranking order as numbered steps, the reader's own ward first:
 * a row joined by a line from `md` up, a plain list below that. */
export function RankingLadder({
  steps,
  locale,
}: {
  steps: { title: string; description: string }[];
  /** Locale for the step numbers, so the Nepali edition shows Devanagari digits. */
  locale: string;
}) {
  return (
    <ol className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-5">
      {steps.map((step, index) => (
        <li key={step.title} className="relative flex gap-4 md:block">
          {index < steps.length - 1 && <span aria-hidden className="absolute top-5.5 left-11 -right-6 hidden h-0.5 bg-neutral-200 md:block dark:bg-neutral-800" />}
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm sm:h-11 sm:w-11 sm:text-base font-bold ${
              index === 0
                ? 'bg-brand text-white'
                : 'border-2 border-neutral-200 bg-white text-neutral-700 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300'
            }`}
          >
            {(index + 1).toLocaleString(locale)}
          </span>
          <div className="min-w-0 md:mt-4 md:pr-4">
            <h3 className="text-base font-bold sm:text-lg text-neutral-950 dark:text-white">{step.title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-neutral-800 dark:text-neutral-200">{step.description}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
