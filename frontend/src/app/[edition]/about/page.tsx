import Link from "next/link";
import { FeatureCard } from "@/components/about/FeatureCard";
import { RankingLadder } from "@/components/about/RankingLadder";
import { PageHero } from "@/components/ui/PageHero";
import { pickBilingual, siteName } from "@/lib/format";
import { editionHref, type Edition } from "@/lib/edition";
import { getSession } from "@/lib/session";

export const metadata = { title: "About us" };

export default async function AboutPage({ params }: { params: Promise<{ edition: Edition }> }) {
  const { edition } = await params;
  const { lang } = await getSession(edition);
  const t = (en: string, np: string) => pickBilingual(en, np, lang);
  const name = siteName(lang);

  const rankingSteps = [
    { title: t('Ward', 'वडा'), description: t('Your own neighbourhood comes first.', 'तपाईंको आफ्नै टोलको समाचार सबैभन्दा पहिले।') },
    { title: t('District', 'जिल्ला'), description: t('Stories from across your district.', 'तपाईंको जिल्लाभरका समाचार।') },
    { title: t('Province', 'प्रदेश'), description: t('What is happening in your province.', 'तपाईंको प्रदेशका गतिविधि।') },
    { title: t('National', 'राष्ट्रिय'), description: t('The big stories from across Nepal.', 'नेपालभरका प्रमुख समाचार।') },
    { title: t('International', 'अन्तर्राष्ट्रिय'), description: t('Major news from around the world.', 'विश्वभरका प्रमुख समाचार।') },
  ];

  return (
    <div className="flex flex-col gap-10 sm:gap-16 lg:gap-24">
      <PageHero
        eyebrow={t('About us', 'हाम्रो बारेमा')}
        title={t('Local news, ranked the way it should be.', 'स्थानीय समाचार, जुन तरिकाले हुनुपर्छ त्यसैगरी क्रमबद्ध।')}
      >
        <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-white/85 sm:mt-6 sm:text-lg">
          {t(
            `${name} is a location-aware news portal built for Nepal: every reader sees news for their own ward first, then the wider picture.`,
            `${name} नेपालको लागि बनाइएको स्थान-आधारित समाचार पोर्टल हो: हरेक पाठकले पहिले आफ्नै वडाको समाचार देख्छन्, त्यसपछि व्यापक तस्बिर।`,
          )}
        </p>
      </PageHero>

      <section className="mx-auto w-full max-w-6xl">
        <div className="max-w-3xl">
          <span className="text-xs font-bold tracking-widest text-brand uppercase">{t('How it works', 'यसले कसरी काम गर्छ')}</span>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-neutral-950 sm:text-3xl dark:text-white">{t('Ward-first ranking', 'वडा-पहिलो क्रम')}</h2>
          <p className="mt-3 text-[15px] leading-relaxed text-neutral-800 sm:text-base dark:text-neutral-200">
            {t(
              'Most outlets treat the whole country as one feed. We rank the other way, so the story on your street never gets buried.',
              'धेरैजसो संस्थाहरूले सम्पूर्ण देशलाई एउटै फिडको रूपमा हेर्छन्। हामी उल्टो क्रममा राख्छौं, ताकि तपाईंको गल्लीको समाचार नछोपियोस्।',
            )}
          </p>
        </div>
        <div className="mt-6 sm:mt-10">
          <RankingLadder steps={rankingSteps} locale={lang === 'np' ? 'ne-NP' : 'en-US'} />
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl">
        <div className="max-w-3xl">
          <span className="text-xs font-bold tracking-widest text-brand uppercase">{t('What sets us apart', 'हामीलाई के कुराले फरक बनाउँछ')}</span>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-neutral-950 sm:text-3xl dark:text-white">{t('A news site built for daily use', 'दैनिक प्रयोगका लागि बनेको समाचार साइट')}</h2>
        </div>
        <div className="mt-6 grid grid-cols-1 gap-4 sm:mt-10 sm:gap-6 md:grid-cols-3">
          <FeatureCard
            icon={
              <svg aria-hidden viewBox="0 0 24 24" fill="none" className="h-6 w-6">
                <circle cx="12" cy="8" r="3.2" stroke="currentColor" strokeWidth="1.6" />
                <path d="M5 20c1.2-3.6 4-5.5 7-5.5s5.8 1.9 7 5.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            }
            title={t('A reporter behind every story', 'हरेक समाचार पछाडि रिपोर्टर')}
            description={t(
              'Every article carries a byline and a reporter profile — no anonymous wire copy pretending to be local coverage.',
              'हरेक समाचारमा लेखकको नाम र रिपोर्टर प्रोफाइल हुन्छ — स्थानीय कभरेज भनी बहाना गर्ने बेनामी सामग्री होइन।',
            )}
          />
          <FeatureCard
            icon={
              <svg aria-hidden viewBox="0 0 24 24" fill="none" className="h-6 w-6">
                <rect x="3.5" y="5" width="17" height="14" rx="2.5" stroke="currentColor" strokeWidth="1.6" />
                <path d="M10.5 9.5v5l4-2.5-4-2.5Z" fill="currentColor" />
              </svg>
            }
            title={t('More than headlines', 'हेडलाइनभन्दा बढी')}
            description={t(
              'Podcasts, radio, TV and video, a Bikram Sambat calendar, and daily rashifal sit alongside the news — a local habit is built from more than just headlines.',
              'पोडकास्ट, रेडियो, टिभी र भिडियो, विक्रम सम्वत् पात्रो, र दैनिक राशिफल समाचारसँगै उपलब्ध छन् — स्थानीय बानी हेडलाइनभन्दा बढी कुराबाट बन्छ।',
            )}
          />
          <FeatureCard
            icon={
              <svg aria-hidden viewBox="0 0 24 24" fill="none" className="h-6 w-6">
                <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.6" />
                <path d="M3.5 12h17M12 3.5c2.4 2.4 3.6 5.2 3.6 8.5s-1.2 6.1-3.6 8.5c-2.4-2.4-3.6-5.2-3.6-8.5S9.6 5.9 12 3.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
              </svg>
            }
            title={t('In English and Nepali', 'अंग्रेजी र नेपालीमा')}
            description={t(
              'The whole site comes in separate English and Nepali editions, and you can switch between them at any time from the header.',
              'पूरै साइट अंग्रेजी र नेपाली संस्करणमा उपलब्ध छ, र तपाईं हेडरबाट जुनसुकै बेला बदल्न सक्नुहुन्छ।',
            )}
          />
        </div>
      </section>

      <section className="mx-auto mb-10 flex w-full max-w-6xl flex-col items-start justify-between gap-4 rounded-2xl bg-neutral-950 p-5 sm:gap-6 sm:p-12 lg:flex-row lg:items-center dark:bg-neutral-900">
        <div className="max-w-2xl">
          <h2 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">{t('Built with reader feedback', 'पाठकको प्रतिक्रियाबाट निर्मित')}</h2>
          <p className="mt-2 text-sm leading-relaxed text-neutral-300 sm:text-base">
            {t(
              'Found a bug, have a story tip, or an idea to make the site better? We read every message.',
              'कुनै त्रुटि भेट्नुभयो, समाचारको जानकारी छ, वा साइट सुधार्ने विचार छ? हामी हरेक सन्देश पढ्छौं।',
            )}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-3">
          <Link href={editionHref(edition, "/feedback")} className="rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold sm:px-6 sm:py-3 sm:text-base text-white transition hover:bg-brand-dark">
            {t('Send us feedback', 'हामीलाई प्रतिक्रिया पठाउनुहोस्')}
          </Link>
          <Link href={editionHref(edition, "/contact")} className="rounded-lg border border-neutral-600 px-4 py-2.5 text-sm font-semibold sm:px-6 sm:py-3 sm:text-base text-white transition hover:border-white">
            {t('Contact us', 'सम्पर्क')}
          </Link>
        </div>
      </section>
    </div>
  );
}
