import { ContactForm } from "@/components/contact/ContactForm";
import { submitEnquiryAction } from "@/features/feedback/actions";
import { getCompanyDetails } from "@/features/feedback/api";
import type { CompanyDetails } from "@/features/feedback/types";
import { CONTACT_EMAIL } from "@/lib/config";
import { pickBilingual } from "@/lib/format";
import { safely } from "@/lib/safe";
import { type Edition } from "@/lib/edition";
import { getSession } from "@/lib/session";

export const metadata = { title: "Contact us" };

export default async function ContactPage({ params }: { params: Promise<{ edition: Edition }> }) {
  const { edition } = await params;
  const { lang } = await getSession(edition);
  const t = (en: string, np: string) => pickBilingual(en, np, lang);

  // Superadmin-edited (dashboard → Company details). A blank field is hidden,
  // as the dashboard form promises; if Django is unreachable only the
  // configured contact email shows.
  const company = await safely<CompanyDetails | null>(getCompanyDetails(), null);
  const email = company ? company.email.trim() : CONTACT_EMAIL;
  const phone = company?.phone.trim() ?? '';
  const dialable = phone.replace(/[^\d+]/g, '');
  // The "+977" country code is shown as a telephone icon instead of text.
  // Strips it however it was typed: "+977", "977", "(+977)", "+९७७", "००९७७", ...
  const localPhone = phone.replace(/^\s*\(?\s*(?:\+|00|००)?\s*(?:977|९७७)\s*\)?[\s.-]*/, '').trim();
  // Name, address and location stack as one block above phone and email.
  const postal = company
    ? [
        pickBilingual(company.name, company.name_np, lang),
        pickBilingual(company.address, company.address_np, lang),
        pickBilingual(company.location, company.location_np, lang),
      ]
        .map((line) => line.trim())
        // A website typed into Address (e.g. "www.nepaliawaz.com") isn't an address — skip it.
        .filter((line) => line && !/^(https?:\/\/|www\.)\S+$/i.test(line))
        .join('\n')
    : '';

  const details = [
    ...(postal ? [{ label: t('Address', 'ठेगाना'), hideLabel: true, tight: false, value: postal }] : []),
    // Phone and email show an icon instead of a visible label (kept for screen readers).
    ...(phone ? [{ label: t('Contact number', 'सम्पर्क नम्बर'), hideLabel: true, tight: false, value: dialable.replace('+', '').length >= 6 ? (
      <a href={`tel:${dialable}`} className="inline-flex items-center gap-2 transition hover:text-brand">
        <span aria-hidden="true" className="shrink-0 text-lg leading-none">☎</span>
        {localPhone}
      </a>
    ) : (
      // Not a dialable number (e.g. a placeholder): show it, but don't link it.
      <span className="inline-flex items-center gap-2">
        <span aria-hidden="true" className="shrink-0 text-lg leading-none">☎</span>
        {phone}
      </span>
    ) }] : []),
    ...(email ? [{ label: t('Email', 'इमेल'), hideLabel: true, tight: Boolean(phone), value: (
      <a href={`mailto:${email}`} className="inline-flex items-center gap-2 break-all transition hover:text-brand">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="size-4 shrink-0">
          <rect x="2" y="4" width="20" height="16" rx="2" />
          <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
        </svg>
        {email}
      </a>
    ) }] : []),
  ];

  return (
    <div className="mx-auto max-w-6xl">
      {/* Desktop: intro in the top-right cell; the company details (left) and the form card
          (right) share the second row, so the details start level with the top of the form;
          the details hug the right edge of their column to sit close to the form.
          Smaller screens stack them: intro, details, form. */}
      <div className="grid grid-cols-1 gap-8 sm:gap-12 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-x-8 lg:gap-y-16">
        <div className="lg:col-start-2">
          <h1 className="text-center text-xl font-extrabold tracking-tight text-neutral-950 sm:text-2xl dark:text-white">
            {t('Get in touch with us', 'हामीलाई सम्पर्क गर्नुहोस्')}
          </h1>
          <p className="mt-4 text-base sm:mt-10 sm:text-xl leading-relaxed font-medium text-black dark:text-white">
            {t(
              "We'd love to hear from you! Whether you have a suggestion, complaint, or general inquiry, feel free to get in touch. Your feedback helps us grow and serve you better.",
              'तपाईंको कुरा सुन्न पाउँदा हामीलाई खुसी लाग्नेछ! सुझाव, गुनासो वा सामान्य जिज्ञासा जे भए पनि हामीलाई निर्धक्क सम्पर्क गर्नुहोस्। तपाईंको प्रतिक्रियाले हामीलाई अझ राम्रो बन्न र तपाईंलाई अझ राम्रो सेवा दिन मद्दत गर्छ।',
            )}
          </p>
        </div>

        <div className="lg:col-start-1 lg:row-start-2 lg:justify-self-end">
          <span className="text-lg font-extrabold tracking-widest text-brand uppercase sm:text-xl">{t('Contact us', 'सम्पर्क')}</span>
          <dl className="mt-2 flex flex-col gap-4">
            {details.map((detail) => (
              <div key={detail.label} className={`flex flex-col gap-1 ${detail.tight ? '-mt-3' : ''}`}>
                {/* Phone and email sit close together; the address keeps the full gap above them. */}
                <dt className={detail.hideLabel ? 'sr-only' : 'text-base font-bold text-neutral-700 dark:text-neutral-300'}>{detail.label}</dt>
                <dd className="text-base font-bold whitespace-pre-line sm:text-lg text-neutral-900 dark:text-neutral-100">{detail.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm shadow-neutral-200/60 lg:col-start-2 lg:row-start-2 dark:border-neutral-800 dark:bg-neutral-900 dark:shadow-none">
          <div className="h-1.5 bg-linear-to-r from-brand to-accent" />
          <div className="p-5 sm:p-10">
            <ContactForm lang={lang} action={submitEnquiryAction.bind(null, edition)} />
          </div>
        </div>
      </div>
    </div>
  );
}
