import Link from "next/link";
import { TeamMemberCard } from "@/components/team/TeamMemberCard";
import { PageHero } from "@/components/ui/PageHero";
import { getTeam } from "@/features/accounts/api";
import type { TeamMember } from "@/features/accounts/types";
import { pickBilingual, siteName, teamMemberRole, teamMemberSummary } from "@/lib/format";
import { editionHref, type Edition } from "@/lib/edition";
import { safely } from "@/lib/safe";
import { getSession } from "@/lib/session";

export const metadata = { title: "Our team" };

/** Card width per org-chart row: the top row gets the widest cards. */
const TIER_WIDTH = ["sm:w-80", "sm:w-72", "sm:w-60"];

/** Org-chart rows: the Editor-in-Chief alone on top (a reporter titled so,
 * else the superadmin standing in), then national and international
 * reporters together, then district, then ward. */
const LEVEL_ROW: Record<string, number> = { national: 1, international: 1, district: 2, ward: 3 };

/** Group Django's roster (Editor-in-Chief first, then most senior level
 * first) into rows, dropping empty ones. */
function tiersByLevel(members: TeamMember[]): TeamMember[][] {
  const rows: TeamMember[][] = [[], [], [], [], []];
  for (const member of members) rows[member.is_editor_in_chief ? 0 : (LEVEL_ROW[member.level] ?? 4)].push(member);
  return rows.filter((row) => row.length > 0);
}

export default async function TeamPage({ params }: { params: Promise<{ edition: Edition }> }) {
  const { edition } = await params;
  const { lang } = await getSession(edition);
  const t = (en: string, np: string) => pickBilingual(en, np, lang);
  const name = siteName(lang);
  const tiers = tiersByLevel(await safely(getTeam(edition), []));

  return (
    <div className="flex flex-col gap-10 sm:gap-16 lg:gap-24">
      <PageHero
        eyebrow={t('Our team', 'हाम्रो टिम')}
        title={t('The people behind the news.', 'समाचार पछाडिका मानिसहरू।')}
      >
        <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-white/85 sm:mt-6 sm:text-lg">
          {t(
            `${name} is made by editors and reporters working together to bring you the news from your own ward first.`,
            `${name} सम्पादक र रिपोर्टरहरूको साझा मेहनतले बनेको हो, ताकि तपाईंले पहिले आफ्नै वडाको समाचार पाउनुहोस्।`,
          )}
        </p>
      </PageHero>

      {/* Org chart: one centred row per level, joined by a short line. */}
      <section aria-label={t('Our team', 'हाम्रो टिम')} className="mx-auto flex w-full max-w-7xl flex-col items-center">
        {tiers.length === 0 && (
          <p className="text-center text-lg text-neutral-800 dark:text-neutral-200">
            {t('Our team will be introduced here soon.', 'हाम्रो टिमको परिचय चाँडै यहाँ आउनेछ।')}
          </p>
        )}
        {tiers.map((tier, index) => (
          <div key={tier[0].id} className="flex w-full flex-col items-center">
            {index > 0 && <div aria-hidden className="h-6 w-0.5 bg-brand/30 sm:h-10" />}
            <ul className="flex w-full flex-wrap justify-center gap-4 sm:gap-6">
              {tier.map((member) => (
                <li key={member.id} className={`w-full ${TIER_WIDTH[Math.min(index, TIER_WIDTH.length - 1)]}`}>
                  <TeamMemberCard
                    name={pickBilingual(member.full_name, member.full_name_np, lang)}
                    role={teamMemberRole(member, lang)}
                    summary={teamMemberSummary(member, lang)}
                    photo={member.photo ?? undefined}
                    href={editionHref(edition, `/team/${member.id}`)}
                    viewLabel={t('View details', 'विस्तृत हेर्नुहोस्')}
                    featured={member.is_editor_in_chief}
                  />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section className="mx-auto mb-10 flex w-full max-w-6xl flex-col items-start justify-between gap-4 rounded-2xl bg-neutral-950 p-5 sm:gap-6 sm:p-12 lg:flex-row lg:items-center dark:bg-neutral-900">
        <div className="max-w-2xl">
          <h2 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">{t('Want to work with us?', 'हामीसँग काम गर्न चाहनुहुन्छ?')}</h2>
          <p className="mt-2 text-sm leading-relaxed text-neutral-300 sm:text-base">
            {t(
              'We are always looking for local reporters who know their ward. Get in touch and tell us about yourself.',
              'हामी आफ्नो वडा राम्ररी चिनेका स्थानीय रिपोर्टरहरूको खोजीमा सधैं छौं। सम्पर्क गरी आफ्नो बारेमा बताउनुहोस्।',
            )}
          </p>
        </div>
        <Link href={editionHref(edition, "/contact")} className="shrink-0 rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold sm:px-6 sm:py-3 sm:text-base text-white transition hover:bg-brand-dark">
          {t('Contact us', 'सम्पर्क')}
        </Link>
      </section>
    </div>
  );
}
