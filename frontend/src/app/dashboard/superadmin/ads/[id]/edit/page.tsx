import Link from "next/link";
import { notFound } from "next/navigation";
import { AdForm } from "@/components/dashboard/AdForm";
import { updateAdAction } from "@/features/ads/actions";
import { getAdForAdmin } from "@/features/ads/api";
import { getSession } from "@/lib/session";

export const metadata = { title: "Edit ad" };

export default async function EditAdPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: idParam } = await params;
  const id = Number(idParam);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const session = await getSession('admin');
  if (!session.accessToken) return null;
  const ad = await getAdForAdmin(id, session.accessToken);
  if (!ad) notFound();

  return (
    <div>
      <Link href="/dashboard/superadmin/ads" className="mb-4 inline-block text-sm font-semibold text-brand hover:underline">
        ← Back to ad slots
      </Link>
      <h1 className="mb-4 text-xl font-bold text-neutral-950 dark:text-white">Edit ad — {ad.advertiser}</h1>
      <AdForm ad={ad} action={updateAdAction.bind(null, ad.id)} />
    </div>
  );
}
