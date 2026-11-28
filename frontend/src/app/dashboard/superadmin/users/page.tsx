import { CreateReporterForm } from "@/components/dashboard/CreateReporterForm";
import { UserRow } from "@/components/dashboard/UserRow";
import { getMe, listUsers } from "@/features/accounts/api";
import { listProvinces } from "@/features/locations/api";
import { getSession } from "@/lib/session";

export const metadata = { title: "Users" };

export default async function UsersPage() {
  const session = await getSession('admin');
  if (!session.accessToken) return null;
  const accessToken = session.accessToken;
  const [me, users, provinces] = await Promise.all([getMe(accessToken), listUsers(accessToken), listProvinces()]);

  return (
    <div>
      <h1 className="mb-4 text-xl font-bold text-neutral-950 dark:text-white">Users</h1>

      <div className="mb-8">
        <CreateReporterForm provinces={provinces.results} />
      </div>
      <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white shadow-sm dark:border-neutral-800 dark:bg-neutral-950">
        <table className="w-full min-w-[960px] text-base">
          <thead>
            <tr className="border-b border-neutral-200 bg-neutral-50 text-left text-sm font-semibold tracking-wide text-neutral-600 uppercase dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-400">
              <th className="px-5 py-4">Name</th>
              <th className="px-5 py-4">Email</th>
              <th className="px-5 py-4">Role</th>
              <th className="px-5 py-4">Edition</th>
              <th className="px-5 py-4">Ward</th>
              <th className="px-5 py-4">Status</th>
              <th className="px-5 py-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100 dark:divide-neutral-900">
            {users.results.map((user) => (
              <UserRow key={user.id} user={user} isSelf={user.id === me.id} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
