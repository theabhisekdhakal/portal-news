import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { TeamAvatar } from "@/components/team/TeamMemberCard";
import { getTeamMember } from "@/features/accounts/api";
import { ApiError } from "@/lib/api-client";
import { bioParagraphs, pickBilingual, teamMemberRole, teamMemberSummary } from "@/lib/format";
import { editionHref, langForEdition, type Edition } from "@/lib/edition";
import { getSession } from "@/lib/session";

type Params = Promise<{ edition: Edition; id: string }>;

/** generateMetadata and the page share one Django retrieve. A non-numeric id,
 * or one Django 404s (other edition, inactive, not a reporter), is a 404 here. */
const loadMember = cache(async (id: string, edition: Edition) => {
  if (!/^\d+$/.test(id)) notFound();
  try {
    return await getTeamMember(Number(id), edition);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
});

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { edition, id } = await params;
  const member = await loadMember(id, edition);
  const lang = langForEdition(edition);
  return {
    title: `${pickBilingual(member.full_name, member.full_name_np, lang)} — ${teamMemberRole(member, lang)}`,
    description: teamMemberSummary(member, lang),
  };
}

export default async function TeamMemberPage({ params }: { params: Params }) {
  const { edition, id } = await params;
  const member = await loadMember(id, edition);
  const { lang } = await getSession(edition);
  const t = (en: string, np: string) => pickBilingual(en, np, lang);
  const name = pickBilingual(member.full_name, member.full_name_np, lang);
  const bio = bioParagraphs(member.bio);
  const links = Object.entries(member.social_links ?? {}).filter(([, url]) => /^https?:\/\//.test(url));

  return (
    <div className="mx-auto mb-10 w-full max-w-4xl">
      <Link href={editionHref(edition, "/team")} className="text-sm font-semibold text-brand transition hover:text-brand-dark">
        ← {t('Back to our team', 'हाम्रो टिममा फर्कनुहोस्')}
      </Link>

      <article className="mt-4 overflow-hidden sm:mt-6 rounded-2xl border border-neutral-200 bg-white shadow-sm shadow-neutral-200/60 dark:border-neutral-800 dark:bg-neutral-900 dark:shadow-none">
        <div className="h-1.5 bg-linear-to-r from-brand to-accent" />
        <div className="flex flex-col items-center gap-5 p-5 sm:gap-8 sm:p-10 md:flex-row md:items-start">
          <TeamAvatar name={name} photo={member.photo ?? undefined} size={176} />
          <div className="w-full text-center md:text-left">
            <h1 className="text-2xl font-extrabold sm:text-3xl tracking-tight text-neutral-950 dark:text-white">{name}</h1>
            <p className="mt-2 text-sm font-semibold tracking-widest text-brand uppercase">{teamMemberRole(member, lang)}</p>
            <p className="mt-3 text-base font-medium text-black sm:mt-4 sm:text-lg dark:text-white">{teamMemberSummary(member, lang)}</p>

            {links.length > 0 && (
              <ul className="mt-4 flex flex-wrap justify-center gap-2 sm:mt-6 sm:gap-3 md:justify-start">
                {links.map(([network, url]) => (
                  <li key={network}>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-full border border-neutral-300 px-4 py-1.5 text-sm font-semibold text-neutral-700 capitalize transition hover:border-brand hover:text-brand dark:border-neutral-700 dark:text-neutral-300"
                    >
                      {network}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {bio.length > 0 && (
          <div className="border-t border-neutral-100 p-5 sm:p-10 dark:border-neutral-800">
            <h2 className="text-xl font-bold text-neutral-950 dark:text-white">{t('About', 'परिचय')}</h2>
            <div className="mt-3 space-y-3 text-[15px] leading-relaxed text-neutral-800 sm:mt-4 sm:space-y-4 sm:text-base dark:text-neutral-200">
              {bio.map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>
          </div>
        )}
      </article>
    </div>
  );
}
