/** `action` is `logoutAction` bound to a session scope by the page that
 * renders this (e.g. `logoutAction.bind(null, edition)` in `[edition]/me/page.tsx`) —
 * see CLAUDE.md §5's leading-argument `.bind()` convention. */
export function LogoutButton({ action }: { action: () => Promise<void> }) {
  return (
    <form action={action}>
      <button type="submit" className="rounded-md border border-neutral-300 px-3 py-1.5 text-sm hover:bg-neutral-100">
        Log out
      </button>
    </form>
  );
}
