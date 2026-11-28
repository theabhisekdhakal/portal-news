import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { SITE_URL } from "@/lib/config";
import { siteName } from "@/lib/format";
import { getBranding } from "@/features/feedback/branding";
import { BrandingInit } from "@/components/layout/BrandingInit";
import { contentLanguage, editionOfPath, requestPathname, siteDescription } from "@/lib/seo";
import { Toaster } from "@/components/ui/Toaster";
import { getSession } from "@/lib/session";
import { readToast, TOAST_COOKIE } from "@/lib/toast";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  await getBranding(); // the superadmin-set site name, for siteName() below
  const name = siteName("en");
  return {
    // Makes every relative URL in page metadata (canonical, og:url, …) absolute.
    metadataBase: new URL(SITE_URL),
    // The edition layout overrides these with each edition's own language;
    // they stand for the edition-less routes (/admin, /dashboard/superadmin).
    title: { default: name, template: `%s | ${name}` },
    applicationName: name,
    description: siteDescription("en"),
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const branding = await getBranding();
  const { theme } = await getSession();
  const toast = await readToast();
  // /np pages are Nepali (`ne` — `np` isn't a language code); everything else is English.
  const lang = contentLanguage(editionOfPath(await requestPathname()) ?? "en");

  return (
    <html
      lang={lang}
      data-theme={theme}
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-neutral-50 text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100">
        <BrandingInit name={branding.name} nameNp={branding.nameNp} />
        {children}
        <Toaster toast={toast} cookieName={TOAST_COOKIE} />
      </body>
    </html>
  );
}
