import { setUserActiveAction, updateUserBioAction, updateUserRoleAction } from '@/features/accounts/actions';
import { BIO_MAX_LENGTH, type ReporterLevel, type RoleName, type User } from '@/features/accounts/types';
import { fromApiEdition } from '@/lib/edition';
import { DeleteUserButton } from './DeleteUserButton';
import { Select } from '@/components/ui/Select';

const ROLES: RoleName[] = ['reader', 'reporter', 'superadmin'];
const LEVELS: ReporterLevel[] = ['ward', 'district', 'national', 'international'];

const SELECT_CLASS =
  'rounded-md border border-neutral-300 bg-white px-2.5 py-2 text-sm text-neutral-800 focus:border-brand focus:outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100';
const BUTTON_CLASS = 'rounded-md px-4 py-2 text-sm font-semibold whitespace-nowrap shadow-sm transition-colors';

const ROLE_STYLES: Record<RoleName, string> = {
  superadmin: 'bg-brand text-white',
  reporter: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300',
  reader: 'bg-neutral-100 text-neutral-600 dark:bg-neutral-900 dark:text-neutral-400',
};

/** One row of the superadmin Users table — a role-change form, an
 * activate/deactivate form and a delete button, all bound-argument Server
 * Actions, matching AdRow.tsx's pattern. The signed-in superadmin's own row
 * skips the controls so they can't lock themselves out. */
export function UserRow({ user, isSelf }: { user: User; isSelf: boolean }) {
  const changeRole = updateUserRoleAction.bind(null, user.id);
  const toggleActive = setUserActiveAction.bind(null, user.id, !user.is_active);
  const saveBio = updateUserBioAction.bind(null, user.id);

  return (
    <tr className="transition-colors hover:bg-neutral-50 dark:hover:bg-neutral-900/50">
      <td className="px-5 py-4 font-semibold whitespace-nowrap text-neutral-900 dark:text-neutral-100">
        {user.full_name}
        {isSelf && <span className="ml-2 text-sm font-normal text-neutral-400">(you)</span>}
        {/* The reporter's "Our team" description — the reporter can also
            write it themselves from their account page. */}
        {user.reporter_profile && (
          <details className="mt-1 font-normal whitespace-normal">
            <summary className="cursor-pointer text-sm text-brand hover:underline">
              Team description{user.reporter_profile.bio ? '' : ' (not set)'}
            </summary>
            <form action={saveBio} className="mt-2 flex w-72 flex-col gap-2">
              <textarea
                name="bio"
                defaultValue={user.reporter_profile.bio}
                maxLength={BIO_MAX_LENGTH}
                rows={4}
                aria-label={`Team description for ${user.full_name}`}
                placeholder="A short description shown on the Our team page. The first sentence appears on their card."
                className="rounded-md border border-neutral-300 bg-white px-2.5 py-2 text-sm text-neutral-800 focus:border-brand focus:outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
              />
              <button type="submit" className={`${BUTTON_CLASS} self-start bg-brand text-white hover:bg-brand/90`}>
                Save description
              </button>
            </form>
          </details>
        )}
      </td>
      <td className="px-5 py-4 text-neutral-600 dark:text-neutral-400">{user.email}</td>
      <td className="px-5 py-4">
        {isSelf ? (
          <span className={`rounded-full px-3 py-1 text-sm font-medium ${ROLE_STYLES[user.role.name]}`}>{user.role.name}</span>
        ) : (
          <form action={changeRole} className="flex items-center gap-2">
            <Select
              name="role"
              defaultValue={user.role.name}
              aria-label="Role"
              options={ROLES.map((role) => ({ value: role, label: role }))}
              className={SELECT_CLASS}
            />
            {/* Only applied when the role is (or becomes) reporter — a district or
                national reporter reviews ward reporters' submissions. */}
            <Select
              name="reporter_level"
              defaultValue={user.reporter_profile?.level ?? 'ward'}
              aria-label="Reporter level"
              options={LEVELS.map((level) => ({ value: level, label: `${level}-level` }))}
              className={SELECT_CLASS}
            />
            <button type="submit" className={`${BUTTON_CLASS} bg-brand text-white hover:bg-brand/90`}>
              Save
            </button>
          </form>
        )}
      </td>
      <td className="px-5 py-4 text-neutral-500 uppercase">{user.edition ? fromApiEdition(user.edition) : 'all'}</td>
      <td className="px-5 py-4 text-neutral-500">{user.ward ?? '—'}</td>
      <td className="px-5 py-4">
        <span
          className={`rounded-full px-3 py-1 text-sm font-medium ${
            user.is_active
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-400'
              : 'bg-neutral-100 text-neutral-500 dark:bg-neutral-900 dark:text-neutral-400'
          }`}
        >
          {user.is_active ? 'Active' : 'Deactivated'}
        </span>
      </td>
      <td className="px-5 py-4">
        {!isSelf && (
          <div className="flex items-center justify-end gap-2">
            <form action={toggleActive}>
              <button
                type="submit"
                className={`${BUTTON_CLASS} border ${
                  user.is_active
                    ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                    : 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                }`}
              >
                {user.is_active ? 'Deactivate' : 'Activate'}
              </button>
            </form>
            <DeleteUserButton id={user.id} email={user.email} />
          </div>
        )}
      </td>
    </tr>
  );
}
