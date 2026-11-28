'use client';

import { deleteUserAction } from '@/features/accounts/actions';

/** The only client piece of UserRow: deleting is permanent, so the browser
 * confirms first. Django still decides whether the delete is allowed. */
export function DeleteUserButton({ id, email }: { id: number; email: string }) {
  const deleteUser = deleteUserAction.bind(null, id, email);

  return (
    <form
      action={deleteUser}
      onSubmit={(event) => {
        if (!window.confirm(`Permanently delete ${email}? Their comments and notifications are deleted too. This cannot be undone.`)) {
          event.preventDefault();
        }
      }}
    >
      <button type="submit" className="rounded-md bg-red-600 px-4 py-2 text-sm font-semibold whitespace-nowrap text-white shadow-sm transition-colors hover:bg-red-700">
        Delete
      </button>
    </form>
  );
}
