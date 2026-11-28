'use client';

/** Deleting is permanent, so the browser confirms first. `action` is
 * `deleteCategoryAction` bound to the category; Django refuses while it still
 * has articles (the toast says so). */
export function DeleteCategoryButton({ action, name }: { action: () => Promise<void>; name: string }) {
  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (!window.confirm(`Delete the category "${name}"? This cannot be undone.`)) event.preventDefault();
      }}
    >
      <button
        type="submit"
        className="rounded-md px-3 py-1.5 text-sm font-semibold text-red-600 transition-colors hover:bg-red-50 dark:hover:bg-red-950/40"
      >
        Delete
      </button>
    </form>
  );
}
