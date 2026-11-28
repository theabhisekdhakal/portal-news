'use client';

import { useTransition } from 'react';
import type { ReactNode } from 'react';

type Option<T extends string> = {
  value: T;
  label: ReactNode;
  sublabel?: ReactNode;
  preview?: ReactNode;
};

export function ToggleGroup<T extends string>({
  value,
  options,
  onSelect,
}: {
  value: T;
  options: Option<T>[];
  onSelect: (value: T) => void | Promise<void>;
}) {
  const [isPending, startTransition] = useTransition();

  return (
    <div className="grid grid-cols-2 gap-3">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            disabled={isPending}
            onClick={() => startTransition(() => onSelect(option.value))}
            className={
              active
                ? 'group relative rounded-xl border-2 border-brand bg-brand/5 p-3 text-left transition disabled:cursor-not-allowed dark:bg-brand/10'
                : 'group relative rounded-xl border-2 border-neutral-200 p-3 text-left transition hover:border-neutral-300 disabled:cursor-not-allowed dark:border-neutral-700 dark:hover:border-neutral-600'
            }
          >
            {active && (
              <span className="absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-brand text-white">
                <svg aria-hidden viewBox="0 0 20 20" fill="none" className="h-3 w-3">
                  <path d="m4 10 4 4 8-8" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            )}
            {option.preview && <div className="mb-3">{option.preview}</div>}
            <span className="block text-base font-semibold text-neutral-950 dark:text-white">{option.label}</span>
            {option.sublabel && (
              <span className="mt-0.5 block text-sm text-neutral-500 dark:text-neutral-400">{option.sublabel}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
