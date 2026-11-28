'use client';

/** The only client piece of EnquiryRow: deleting is permanent, so the browser
 * confirms first. `action` is `deleteEnquiryAction` bound to the enquiry id. */
export function DeleteEnquiryButton({ action, subject }: { action: () => Promise<void>; subject: string }) {
  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (!window.confirm(`Permanently delete the enquiry "${subject}"? This cannot be undone.`)) {
          event.preventDefault();
        }
      }}
    >
      <button
        type="submit"
        className="rounded-md px-4 py-2 text-sm font-semibold text-red-600 transition-colors hover:bg-red-50 dark:hover:bg-red-950/40"
      >
        Delete
      </button>
    </form>
  );
}
