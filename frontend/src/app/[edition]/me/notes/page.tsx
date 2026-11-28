import Link from "next/link";
import { redirect } from "next/navigation";
import { NoteCard } from "@/components/notes/NoteCard";
import { NoteForm } from "@/components/notes/NoteForm";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { Pagination } from "@/components/ui/Pagination";
import { saveNoteAction } from "@/features/notes/actions";
import { listNotes } from "@/features/notes/api";
import { editionHref, type Edition } from "@/lib/edition";
import { pickBilingual } from "@/lib/format";
import { getSession } from "@/lib/session";
import { NOINDEX } from "@/lib/seo";

export const metadata = { title: "My notes", robots: NOINDEX };

export default async function MyNotesPage({
  params,
  searchParams,
}: {
  params: Promise<{ edition: Edition }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const [{ edition }, { page: pageParam }] = await Promise.all([params, searchParams]);
  const session = await getSession(edition);
  if (!session.accessToken) redirect(editionHref(edition, "/login"));

  const page = Math.max(1, Number(pageParam) || 1);
  const notes = await listNotes(session.accessToken, { page });
  const t = (en: string, np: string) => pickBilingual(en, np, session.lang);

  return (
    <div className="max-w-2xl">
      <p className="mb-3 text-sm">
        <Link href={editionHref(edition, "/me")} className="font-medium text-brand hover:underline">
          ← {t("My account", "मेरो खाता")}
        </Link>
      </p>
      <PageHeader icon="📝" title={t("My notes", "मेरा नोटहरू")} description={t("Private to you — pin a note to a date to see it on the calendar.", "तपाईंलाई मात्र देखिने — पात्रोमा देखाउन नोटलाई मितिमा राख्नुहोस्।")} />

      <section className="mb-8 rounded-lg border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
        <h2 className="mb-3 font-semibold">{t("New note", "नयाँ नोट")}</h2>
        <NoteForm lang={session.lang} action={saveNoteAction.bind(null, edition, null)} />
      </section>

      {notes.results.length === 0 ? (
        <EmptyState title={t("No notes yet", "अहिलेसम्म कुनै नोट छैन")} />
      ) : (
        <div className="space-y-3">
          {notes.results.map((note) => (
            <NoteCard key={note.id} note={note} edition={edition} lang={session.lang} />
          ))}
        </div>
      )}

      <Pagination basePath={editionHref(edition, "/me/notes")} page={page} hasNext={Boolean(notes.next)} hasPrevious={Boolean(notes.previous)} />
    </div>
  );
}
