import { CategoryForm } from "@/components/dashboard/CategoryForm";
import { DeleteCategoryButton } from "@/components/dashboard/DeleteCategoryButton";
import { deleteCategoryAction, saveCategoryAction } from "@/features/news/actions";
import { getCategories } from "@/features/news/api";
import type { Category, CategoryTree } from "@/features/news/types";

export const metadata = { title: "Categories" };

const EDITIONS = [
  { edition: "en", api: "en", label: "English edition (/en)" },
  { edition: "np", api: "ne", label: "Nepali edition (/np)" },
] as const;

/** Superadmin: every category of both editions — add new ones, rename, set
 * which appear in the header menu (and in what order), nest, delete. */
export default async function CategoriesPage() {
  const trees = await Promise.all(EDITIONS.map((e) => getCategories(e.edition)));
  const parentOptions = (tree: CategoryTree[]) =>
    tree.map((c) => ({ id: c.id, name: c.name_np ? `${c.name} · ${c.name_np}` : c.name, edition: c.edition }));

  return (
    <div className="max-w-6xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-neutral-950 dark:text-white">Categories</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Each edition has its own categories. “Show in header menu” puts a category in the site’s main menu (lowest
          position first); every category is listed in the footer and gets its own page.
        </p>
      </div>

      <section className="rounded-lg border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
        <h2 className="mb-3 text-sm font-semibold text-neutral-900 dark:text-white">Add a category</h2>
        <CategoryForm
          action={saveCategoryAction.bind(null, null)}
          values={{ name: "", name_np: "", slug: "", parent: null, edition: "en", show_in_menu: false, menu_order: 0 }}
          parents={trees.flatMap(parentOptions)}
          submitLabel="Add category"
        />
      </section>

      {EDITIONS.map((e, index) => {
        const tree = trees[index];
        const rows: { category: Category | CategoryTree; depth: number }[] = tree.flatMap((top) => [
          { category: top, depth: 0 },
          ...top.children.map((child) => ({ category: child, depth: 1 })),
        ]);
        return (
          <section key={e.edition} className="rounded-lg border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
            <h2 className="border-b border-neutral-200 px-4 py-3 text-sm font-semibold text-neutral-900 dark:border-neutral-800 dark:text-white">
              {e.label} · {rows.length}
            </h2>
            {rows.length === 0 && <p className="px-4 py-6 text-sm text-neutral-500">No categories yet.</p>}
            <ul className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {rows.map(({ category, depth }) => (
                <li key={category.id} className={depth ? "pl-8" : ""}>
                  <details className="group px-4 py-3">
                    <summary className="flex cursor-pointer list-none items-center gap-3 text-sm">
                      <span className="font-medium text-neutral-900 dark:text-white">
                        {depth ? "↳ " : ""}
                        {category.name}
                      </span>
                      {category.name_np && <span className="text-neutral-500">{category.name_np}</span>}
                      <code className="text-xs text-neutral-400">/{category.slug}</code>
                      {category.show_in_menu && (
                        <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[11px] font-semibold text-brand">
                          Menu #{category.menu_order}
                        </span>
                      )}
                      <span className="ml-auto text-xs text-brand group-open:hidden">Edit</span>
                    </summary>
                    <div className="mt-3 space-y-3">
                      <CategoryForm
                        action={saveCategoryAction.bind(null, category.id)}
                        values={{
                          name: category.name,
                          name_np: category.name_np,
                          slug: category.slug,
                          parent: "parent" in category ? category.parent : null,
                          edition: category.edition,
                          show_in_menu: category.show_in_menu,
                          menu_order: category.menu_order,
                        }}
                        parents={parentOptions(tree).filter((p) => p.id !== category.id)}
                        submitLabel="Save"
                        lockEdition
                      />
                      <DeleteCategoryButton action={deleteCategoryAction.bind(null, category.id, e.api)} name={category.name} />
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
