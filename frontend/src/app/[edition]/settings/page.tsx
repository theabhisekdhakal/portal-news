import { SettingCard } from "@/components/settings/SettingCard";
import { ToggleGroup } from "@/components/settings/ToggleGroup";
import { setThemeAction, setTimeFormatAction } from "@/features/preferences/actions";
import { pickBilingual, siteName } from "@/lib/format";
import type { Edition } from "@/lib/edition";
import { getSession } from "@/lib/session";
import { NOINDEX } from "@/lib/seo";

export const metadata = { title: "Settings", robots: NOINDEX };

function ThemePreview({ variant }: { variant: 'light' | 'dark' }) {
  const isDark = variant === 'dark';
  return (
    <div
      className={
        isDark
          ? 'flex h-16 flex-col gap-1.5 rounded-lg border border-neutral-700 bg-neutral-950 p-2'
          : 'flex h-16 flex-col gap-1.5 rounded-lg border border-neutral-200 bg-white p-2'
      }
    >
      <div className="flex items-center gap-1">
        <span className="h-1.5 w-1.5 rounded-full bg-brand" />
        <span className={isDark ? 'h-1.5 w-8 rounded-full bg-neutral-700' : 'h-1.5 w-8 rounded-full bg-neutral-200'} />
      </div>
      <span className={isDark ? 'h-1.5 w-full rounded-full bg-neutral-800' : 'h-1.5 w-full rounded-full bg-neutral-100'} />
      <span className={isDark ? 'h-1.5 w-2/3 rounded-full bg-neutral-800' : 'h-1.5 w-2/3 rounded-full bg-neutral-100'} />
    </div>
  );
}

export default async function SettingsPage({ params }: { params: Promise<{ edition: Edition }> }) {
  const { edition } = await params;
  const { lang, theme, timeFormat } = await getSession(edition);
  const t = (en: string, np: string) => pickBilingual(en, np, lang);

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-8 text-2xl font-bold text-neutral-950 dark:text-white">{t('Settings', 'सेटिङहरू')}</h1>

      <div className="flex flex-col gap-5">
        <SettingCard
          icon={
            <svg aria-hidden viewBox="0 0 24 24" fill="none" className="h-5 w-5">
              <path
                d="M12 3v2m0 14v2m9-9h-2M5 12H3m14.95 6.95-1.41-1.41M6.46 6.46 5.05 5.05m13.9 0-1.41 1.41M6.46 17.54l-1.41 1.41"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
              <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.6" />
            </svg>
          }
          title={t('Theme', 'थिम')}
          description={t(`Choose how ${siteName('en')} looks on this device.`, `यो डिभाइसमा ${siteName('np')} कस्तो देखिने भन्ने छान्नुहोस्।`)}
        >
          <ToggleGroup
            value={theme}
            onSelect={setThemeAction}
            options={[
              { value: 'light', label: t('Light', 'उज्यालो'), preview: <ThemePreview variant="light" /> },
              { value: 'dark', label: t('Dark', 'अँध्यारो'), preview: <ThemePreview variant="dark" /> },
            ]}
          />
        </SettingCard>

        <SettingCard
          icon={
            <svg aria-hidden viewBox="0 0 24 24" fill="none" className="h-5 w-5">
              <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6" />
              <path d="M12 7v5l3.5 2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          }
          title={t('Time format', 'समय ढाँचा')}
          description={t('Pick how times are displayed across the site.', 'साइटभर समय कसरी देखाउने भन्ने छान्नुहोस्।')}
        >
          <ToggleGroup
            value={timeFormat}
            onSelect={setTimeFormatAction}
            options={[
              { value: '12', label: t('12-hour', '१२ घण्टा'), sublabel: '3:45 PM' },
              { value: '24', label: t('24-hour', '२४ घण्टा'), sublabel: '15:45' },
            ]}
          />
        </SettingCard>
      </div>
    </div>
  );
}
