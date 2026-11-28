import { sortCategoriesByPriority } from '@/features/news/client-ranking';

type MenuCategory = { slug: string; name: string; show_in_menu: boolean; menu_order: number };

/** The superadmin's menu sections first (Categories dashboard: "Show in menu",
 * by menu order) — the header nav and the top of the footer's category list —
 * then every other category by homepage priority. */
export function orderBySections<T extends MenuCategory>(categories: T[]): T[] {
  const main = categories
    .filter((c) => c.show_in_menu)
    .sort((a, b) => a.menu_order - b.menu_order || a.name.localeCompare(b.name));
  const rest = sortCategoriesByPriority(categories.filter((c) => !c.show_in_menu));
  return [...main, ...rest];
}
