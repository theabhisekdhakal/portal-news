import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AutoRefresh } from "@/components/layout/AutoRefresh";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { PageShortcuts } from "@/components/layout/PageShortcuts";
import { isEdition } from "@/lib/edition";
import { siteName } from "@/lib/format";
import { getBranding } from "@/features/feedback/branding";
import { bothEditions, pageAlternates, requestPathname, siteDescription, socialMetadata } from "@/lib/seo";

// Only /en and /np exist — anything else 404s (CLAUDE.md pasted-content Phase 2).
export function generateStaticParams() {
  return [{ edition: "en" }, { edition: "np" }];
}

/** Defaults for every page of an edition, in its language: the title
 * template, and — for pages that set none of their own — a self-referencing
 * canonical with hreflang to the same page in the other edition, plus the
 * site share card. Pages with their own canonical/description/share image
 * (home, category, article) override these. */
export async function generateMetadata({ params }: LayoutProps<"/[edition]">): Promise<Metadata> {
  const { edition } = await params;
  if (!isEdition(edition)) return {};

  await getBranding(); // the superadmin-set site name, for siteName() below
  const name = siteName(edition);
  const description = siteDescription(edition);
  // `/np/calendar` -> `/calendar`, so the other edition's twin is `/en/calendar`.
  const rest = (await requestPathname()).replace(/^\/(en|np)(?=\/|$)/, "") || "/";
  const paths = bothEditions(rest);

  return {
    title: { default: name, template: `%s | ${name}` },
    applicationName: name,
    description,
    alternates: pageAlternates(edition, paths),
    ...socialMetadata({ edition, title: name, description, path: paths[edition] }),
  };
}

export default async function EditionLayout({ children, params }: LayoutProps<"/[edition]">) {
  const { edition } = await params;
  if (!isEdition(edition)) notFound();

  return (
    <>
      {/* New and updated stories appear without a manual reload. */}
      <AutoRefresh />
      <Header edition={edition} />
      <main className="mx-auto w-full max-w-[1800px] flex-1 px-4 pt-2 pb-6 sm:px-6 sm:py-6 lg:px-10 xl:px-14">
        <PageShortcuts edition={edition} />
        {children}
      </main>
      <Footer edition={edition} />
    </>
  );
}
