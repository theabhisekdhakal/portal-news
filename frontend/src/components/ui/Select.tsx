'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type Ref } from 'react';
import { createPortal } from 'react-dom';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

/** Gap between the field and its list, and the least room the list may have
 * before the page is scrolled to make more. */
const GAP = 4;
const MIN_LIST_HEIGHT = 200;
const MAX_LIST_HEIGHT = 320;

const noopSubscribe = () => () => {};

/** False while the server renders and while React hydrates, true afterwards —
 * without a mount effect. Until then the trigger has no click/key handlers
 * attached, so a pick made then would silently go nowhere. */
function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

/**
 * Drop-in for a native `<select>` whose list always opens *below* the field —
 * a native one flips upward near the bottom of the screen, and no CSS can
 * stop it. The list is portalled to `<body>` with fixed positioning so a
 * table's overflow or the dashboard shell's `transform` can't clip it.
 *
 * It submits through an `<input name>` like the `<select>` it replaces, so
 * Server Actions read it from `formData` unchanged. Works controlled
 * (`value` + `onChange`) or uncontrolled (`defaultValue`).
 */
export function Select({
  name,
  options,
  value,
  defaultValue = '',
  onChange,
  placeholder = 'Select…',
  required,
  disabled,
  className = '',
  'aria-label': ariaLabel,
  inputRef,
  error,
}: {
  name?: string;
  options: SelectOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** Shown while nothing is picked. */
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  /** Field styling (border, padding, colors) — same classes the `<select>` had. */
  className?: string;
  'aria-label'?: string;
  /** The submitted input, for code that sets the value just before a submit. */
  inputRef?: Ref<HTMLInputElement>;
  /** A server-side error for this field — shown under it, and marks it
   * `aria-invalid`. Hidden again once the user picks something else. */
  error?: string;
}) {
  const [internal, setInternal] = useState(defaultValue);
  const current = value ?? internal;
  const hydrated = useHydrated();
  const errorId = useId();
  // Show each new error until the next pick (adjusting state during render,
  // not in an effect — https://react.dev/learn/you-might-not-need-an-effect).
  const [shownError, setShownError] = useState(error);
  const [lastError, setLastError] = useState(error);
  if (error !== lastError) {
    setLastError(error);
    setShownError(error);
  }
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [position, setPosition] = useState<{ top: number; left: number; width: number; maxHeight: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();

  // The label shown and the value submitted both come from this one option,
  // so they can't disagree: a value that isn't among the options (say, a
  // ward from a list that has since reloaded) submits as empty — which
  // `required` then catches — instead of a value the field doesn't show.
  const selected = options.find((option) => option.value === current);
  const submittedValue = selected?.value ?? '';

  function choose(option: SelectOption) {
    if (option.disabled) return;
    if (value === undefined) setInternal(option.value);
    setShownError(undefined);
    onChange?.(option.value);
    setOpen(false);
    triggerRef.current?.focus();
  }

  function openList() {
    if (disabled || options.length === 0) return;
    const trigger = triggerRef.current;
    // Not enough room below — scroll the page up rather than open upward.
    if (trigger && window.innerHeight - trigger.getBoundingClientRect().bottom < MIN_LIST_HEIGHT) {
      trigger.scrollIntoView({ block: 'center' });
    }
    const index = options.findIndex((option) => option.value === current);
    setActive(index >= 0 ? index : options.findIndex((option) => !option.disabled));
    setOpen(true);
  }

  // Pin the list under the field, and keep it there as the page scrolls.
  useLayoutEffect(() => {
    if (!open) return;
    function place() {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const top = rect.bottom + GAP;
      setPosition({
        top,
        left: rect.left,
        width: rect.width,
        maxHeight: Math.min(MAX_LIST_HEIGHT, Math.max(window.innerHeight - top - GAP * 2, 120)),
      });
    }
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open]);

  // Close on any click outside the field and its list.
  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (!triggerRef.current?.contains(target) && !listRef.current?.contains(target)) setOpen(false);
    }
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  useEffect(() => {
    if (open && active >= 0) listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  function step(from: number, direction: 1 | -1) {
    for (let i = from + direction; i >= 0 && i < options.length; i += direction) {
      if (!options[i].disabled) return i;
    }
    return from;
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
        event.preventDefault();
        openList();
      }
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((i) => step(i, event.key === 'ArrowDown' ? 1 : -1));
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (options[active]) choose(options[active]);
    } else if (event.key === 'Escape' || event.key === 'Tab') {
      setOpen(false);
    }
  }

  return (
    <>
      <div className="relative">
        <button
          ref={triggerRef}
          type="button"
          role="combobox"
          aria-label={ariaLabel}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listId}
          aria-busy={hydrated ? undefined : true}
          aria-invalid={shownError ? true : undefined}
          aria-describedby={shownError ? errorId : undefined}
          // Not interactive until hydrated (see useHydrated); `disabled` alone
          // would also drop it from the tab order, which is what we want here.
          disabled={disabled || !hydrated}
          onClick={() => (open ? setOpen(false) : openList())}
          onKeyDown={onKeyDown}
          className={`flex w-full items-center justify-between gap-2 text-left ${
            hydrated ? 'disabled:cursor-not-allowed' : 'cursor-progress animate-pulse opacity-70'
          } ${shownError ? 'ring-2 ring-red-500/70' : ''} ${className}`}
        >
          <span className={`truncate ${selected ? '' : 'text-neutral-400'}`}>{selected?.label ?? placeholder}</span>
          <svg aria-hidden viewBox="0 0 20 20" className="h-4 w-4 shrink-0 fill-current opacity-60">
            <path d="M5.3 7.3a1 1 0 0 1 1.4 0L10 10.6l3.3-3.3a1 1 0 1 1 1.4 1.4l-4 4a1 1 0 0 1-1.4 0l-4-4a1 1 0 0 1 0-1.4Z" />
          </svg>
        </button>

        {/* Visually hidden but focusable-by-validation, so `required` still
            blocks the submit with the browser's own message. */}
        <input
          ref={inputRef}
          name={name}
          value={submittedValue}
          required={required}
          // Only a real `disabled` keeps it out of the submission — while
          // hydrating, a no-JS submit must still send the default.
          disabled={disabled}
          onChange={() => {}}
          onFocus={() => triggerRef.current?.focus()}
          tabIndex={-1}
          aria-hidden
          className="pointer-events-none absolute bottom-0 left-1/2 h-px w-px opacity-0"
        />

        {open &&
          position &&
          createPortal(
            <ul
              ref={listRef}
              id={listId}
              role="listbox"
              style={{ top: position.top, left: position.left, width: position.width, maxHeight: position.maxHeight }}
              className="fixed z-[1000] overflow-y-auto rounded-md border border-neutral-200 bg-white py-1 text-base text-neutral-900 shadow-lg dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
            >
              {options.map((option, i) => (
                <li
                  key={option.value}
                  role="option"
                  aria-selected={option.value === current}
                  aria-disabled={option.disabled}
                  onPointerEnter={() => !option.disabled && setActive(i)}
                  onClick={() => choose(option)}
                  className={`cursor-pointer px-3 py-2 ${
                    option.disabled
                      ? 'cursor-default text-neutral-400'
                      : i === active
                        ? 'bg-brand/10 text-brand'
                        : ''
                  } ${option.value === current ? 'font-semibold' : ''}`}
                >
                  {option.label}
                </li>
              ))}
            </ul>,
            document.body,
          )}
      </div>
      {/* Outside the `relative` box, so the hidden input (and the browser's
          "required" bubble) stays pinned to the trigger. */}
      {shownError && (
        <p id={errorId} className="mt-1 text-sm font-normal text-red-600 dark:text-red-400">
          {shownError}
        </p>
      )}
    </>
  );
}
