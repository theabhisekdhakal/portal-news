import { redirect } from "next/navigation";
import { LogoutButton } from "@/components/accounts/LogoutButton";
import { SuperadminNav, type NavCategoryGroup } from "@/components/dashboard/SuperadminNav";
import { AutoRefresh } from "@/components/layout/AutoRefresh";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { getMe } from "@/features/accounts/api";
import { logoutAction } from "@/features/accounts/actions";
import { getCategories } from "@/features/news/api";
import type { CategoryTree } from "@/features/news/types";
import { safely } from "@/lib/safe";
import { getSession } from "@/lib/session";
import { NOINDEX } from "@/lib/seo";

// Newsroom tools, never search results — every page under here inherits this.
export const metadata = { robots: NOINDEX };

// Centralizes the guard every superadmin page used to repeat individually
// (getSession('admin') -> redirect if no token -> getMe -> redirect if not
// superadmin) and the shared chrome (sidebar nav + top bar) around every
// section, so /dashboard/superadmin/* reads as one dashboard instead of 5
// separate pages.

export default async function SuperadminLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession('admin');
  if (!session.accessToken) redirect("/admin/enter");

  const me = await getMe(session.accessToken);
  if (me.role.name !== "superadmin") redirect("/");

  // Sidebar category filter for the Articles table — both editions, since a
  // superadmin manages both (each edition has its own category ids).
  const [enCategories, npCategories] = await Promise.all([
    safely(getCategories("en"), [] as CategoryTree[]),
    safely(getCategories("np"), [] as CategoryTree[]),
  ]);
  const categoryGroups: NavCategoryGroup[] = [
    { label: "English", categories: enCategories.map((c) => ({ id: c.id, name: c.name })) },
    { label: "Nepali", categories: npCategories.map((c) => ({ id: c.id, name: c.name_np || c.name })) },
  ].filter((group) => group.categories.length > 0);

  return (
    <div className="flex min-h-screen flex-col bg-neutral-50 dark:bg-neutral-950">
      {/* The same site-wide Header/Footer every public page uses — superadmin
          is edition-less (manages both), so 'en' here is only ever used to
          build this bar's own links (Home, categories, ...), never to gate
          anything: Header/Footer independently check the 'admin' session for
          their own account-menu/role logic. */}
      <Header edition="en" />
      {/* New submissions and comments appear in the queues without a manual reload. */}
      <AutoRefresh />

      {/* Dashboard-specific sub-header, flush and unrounded, sitting between
          the site Header above and the sidebar/content below. */}
      <header className="flex items-center justify-between gap-4 border-b border-neutral-200 bg-white px-4 py-4 dark:border-neutral-800 dark:bg-neutral-900">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-lg font-bold text-white">
            {me.full_name.charAt(0).toUpperCase()}
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-neutral-950 dark:text-white">Admin dashboard</h1>
              <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-brand uppercase">
                Superadmin
              </span>
            </div>
            <p className="text-sm text-neutral-500 dark:text-neutral-400">{me.full_name}</p>
          </div>
        </div>
        <LogoutButton action={logoutAction.bind(null, 'admin')} />
      </header>

      {/* No max-width and a flat gutter, unlike the public site's centered
          1800px shell — this is an internal data tool (column-heavy
          news/users tables), so it should use the full viewport on any
          monitor instead of growing side margins on wider screens. */}
      <div className="flex flex-1 flex-col gap-6 px-4 py-6 lg:flex-row">
        <SuperadminNav categoryGroups={categoryGroups} />
        <div className="min-w-0 flex-1">{children}</div>
      </div>

      <Footer edition="en" />
    </div>
  );
}
