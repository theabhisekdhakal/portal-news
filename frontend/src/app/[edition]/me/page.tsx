import Link from "next/link";
import { redirect } from "next/navigation";
import { LogoutButton } from "@/components/accounts/LogoutButton";
import { getMe } from "@/features/accounts/api";
import { logoutAction, updateMyBioAction } from "@/features/accounts/actions";
import { BIO_MAX_LENGTH } from "@/features/accounts/types";
import { getWardLocation } from "@/features/locations/api";
import { editionHref, type Edition } from "@/lib/edition";
import { formatWardLocation, pickBilingual, roleLabel } from "@/lib/format";
import { safely } from "@/lib/safe";
import { getSession } from "@/lib/session";
import { NOINDEX } from "@/lib/seo";

export const metadata = { title: "My account", robots: NOINDEX };

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 px-4 py-3 text-sm">
      <dt className="shrink-0 text-neutral-500">{label}</dt>
      <dd className="min-w-0 text-right font-medium break-words text-neutral-900">{value}</dd>
    </div>
  );
}

export default async function MePage({ params }: { params: Promise<{ edition: Edition }> }) {
  const { edition } = await params;
  const session = await getSession(edition);
  if (!session.accessToken) redirect(editionHref(edition, "/login"));

  const user = await getMe(session.accessToken);
  const wardLocation = user.ward ? await safely(getWardLocation(user.ward), null) : null;

  const canPublish = user.role.name === "reporter" || user.role.name === "superadmin";
  // /dashboard picks the landing page: a district (or national/international)
  // reporter's review queue, everyone else's own articles.
  const dashboardHref = user.role.name === "superadmin" ? "/dashboard/superadmin" : editionHref(edition, "/dashboard");
  const role = roleLabel(user.role.name, user.reporter_profile?.level);
  const t = (en: string, np: string) => pickBilingual(en, np, session.lang);

  return (
    <div className="max-w-md">
      <h1 className="mb-4 text-2xl font-bold">My account</h1>
      <dl className="divide-y divide-neutral-200 rounded-lg border border-neutral-200 bg-white">
        <Row label="Name" value={user.full_name} />
        <Row label="Email" value={user.email} />
        <Row label="Phone" value={user.phone || "—"} />
        <Row label="Role" value={role} />
        <Row label="Ward" value={wardLocation ? formatWardLocation(wardLocation, session.lang) : user.ward ? `#${user.ward}` : "Not set"} />
      </dl>

      {/* Reporters describe themselves for the public "Our team" page; the
          superadmin can edit it too (dashboard → Users). */}
      {user.reporter_profile && (
        <form action={updateMyBioAction.bind(null, edition)} className="mt-4 rounded-lg border border-neutral-200 bg-white p-4">
          <label htmlFor="bio" className="block text-sm font-medium text-neutral-900">
            {t("About you", "तपाईंको परिचय")}
          </label>
          <p className="mt-1 text-sm text-neutral-500">
            {t(
              "Shown on the Our team page. The first sentence appears on your card; the rest when readers open your details.",
              "हाम्रो टिम पृष्ठमा देखिन्छ। पहिलो वाक्य तपाईंको कार्डमा, बाँकी पाठकले विस्तृत खोल्दा देखिन्छ।",
            )}
          </p>
          <textarea
            id="bio"
            name="bio"
            defaultValue={user.reporter_profile.bio}
            maxLength={BIO_MAX_LENGTH}
            rows={5}
            className="mt-3 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:border-brand focus:outline-none"
          />
          <button type="submit" className="mt-3 rounded-md bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-dark">
            {t("Save", "सुरक्षित गर्नुहोस्")}
          </button>
        </form>
      )}

      <Link
        href={editionHref(edition, "/me/notes")}
        className="group mt-4 flex items-center justify-between gap-3 rounded-lg border border-neutral-200 bg-white px-4 py-3 text-sm transition hover:border-brand/40 hover:bg-brand/5"
      >
        <span className="min-w-0">
          <span className="block font-medium text-neutral-900">{pickBilingual("My notes", "मेरा नोटहरू", session.lang)}</span>
          <span className="block text-neutral-500">{pickBilingual("Your private notes and calendar reminders", "तपाईंका निजी नोट र पात्रो सम्झनाहरू", session.lang)}</span>
        </span>
        <span aria-hidden className="shrink-0 text-brand transition group-hover:translate-x-0.5">→</span>
      </Link>

      {canPublish && (
        <Link
          href={dashboardHref}
          className="group mt-4 flex items-center justify-between gap-3 rounded-lg border border-neutral-200 bg-white px-4 py-3 text-sm transition hover:border-brand/40 hover:bg-brand/5"
        >
          <span className="min-w-0">
            <span className="block font-medium text-neutral-900">Go to your {role.toLowerCase()} dashboard</span>
            <span className="block text-neutral-500">
              {user.role.name === "superadmin" ? "Manage articles, users, comments and ads" : "Write, manage and track your articles"}
            </span>
          </span>
          <span aria-hidden className="shrink-0 text-brand transition group-hover:translate-x-0.5">→</span>
        </Link>
      )}

      <div className="mt-6">
        <LogoutButton action={logoutAction.bind(null, edition)} />
      </div>
    </div>
  );
}
