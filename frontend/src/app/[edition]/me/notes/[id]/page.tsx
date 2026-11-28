import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { NoteForm } from "@/components/notes/NoteForm";
import { PageHeader } from "@/components/ui/PageHeader";
import { saveNoteAction } from "@/features/notes/actions";
import { getNote } from "@/features/notes/api";
import { ApiError } from "@/lib/api-client";
import { editionHref, type Edition } from "@/lib/edition";
import { pickBilingual } from "@/lib/format";
import { getSession } from "@/lib/session";
import { NOINDEX } from "@/lib/seo";

export const metadata = { title: "Edit note", robots: NOINDEX };

export default async function EditNotePage({ params }: { params: Promise<{ edition: Edition; id: string }> }) {
  const { edition, id } = await params;
  const session = await getSession(edition);
  if (!session.accessToken) redirect(editionHref(edition, "/login"));

  const noteId = Number(id);
  if (!Number.isInteger(noteId) || noteId <= 0) notFound();
  // Someone else's note is a 404 from Django, same as a missing one.
  const note = await getNote(noteId, session.accessToken).catch((error) => {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  });
  const t = (en: string, np: string) => pickBilingual(en, np, session.lang);

  return (
    <div className="max-w-2xl">
      <p className="mb-3 text-sm">
        <Link href={editionHref(edition, "/me/notes")} className="font-medium text-brand hover:underline">
          ← {t("My notes", "मेरा नोटहरू")}
        </Link>
      </p>
      <PageHeader icon="📝" title={t("Edit note", "नोट सम्पादन")} />
      <section className="rounded-lg border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
        <NoteForm lang={session.lang} action={saveNoteAction.bind(null, edition, note.id)} note={note} />
      </section>
    </div>
  );
}
