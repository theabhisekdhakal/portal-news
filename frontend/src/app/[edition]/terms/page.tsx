import { LegalPage } from "@/components/legal/LegalPage";
import { getBranding } from "@/features/feedback/branding";
import { pickBilingual, siteName } from "@/lib/format";
import type { Edition } from "@/lib/edition";
import { getSession } from "@/lib/session";

export const metadata = { title: "Terms of Use" };

export default async function TermsPage({ params }: { params: Promise<{ edition: Edition }> }) {
  const { email } = await getBranding();
  const { edition } = await params;
  const { lang } = await getSession(edition);
  const t = (en: string, np: string) => pickBilingual(en, np, lang);

  return (
    <LegalPage
      lang={lang}
      edition={edition}
      eyebrow={t('Terms of Use', 'प्रयोगका सर्तहरू')}
      title={t('The rules for using this site', 'यो साइट प्रयोग गर्ने नियमहरू')}
      updated={t('Last updated: 29 October 2026', 'अन्तिम अद्यावधिक: २०८३ कार्तिक १२')}
      intro={t(
        `By using ${siteName('en')}, you agree to these terms. If you do not agree, please do not use the site.`,
        `${siteName('np')} प्रयोग गरेर तपाईं यी सर्तहरूमा सहमत हुनुहुन्छ। सहमत नभएमा कृपया साइट प्रयोग नगर्नुहोस्।`,
      )}
      sections={[
        {
          heading: t('Your account', 'तपाईंको खाता'),
          body: [
            t(
              'You are responsible for keeping your login details safe and for activity under your account. Give accurate information when you register. We may suspend accounts that break these terms.',
              'आफ्नो लग इन विवरण सुरक्षित राख्ने र आफ्नो खाताबाट हुने गतिविधिको जिम्मेवारी तपाईंको हो। दर्ता गर्दा सही जानकारी दिनुहोस्। यी सर्तहरू उल्लङ्घन गर्ने खाता हामी निलम्बन गर्न सक्छौं।',
            ),
          ],
        },
        {
          heading: t('Comments and feedback', 'टिप्पणी र प्रतिक्रिया'),
          body: [
            t(
              'Do not post anything unlawful, defamatory, hateful, obscene, misleading or spam, and do not impersonate others. Comments are moderated, and we may remove any comment without notice. You remain responsible for what you post.',
              'गैरकानूनी, मानहानिकारक, घृणाजन्य, अश्लील, भ्रामक वा स्प्याम सामग्री नराख्नुहोस्, र अरूको नक्कल नगर्नुहोस्। टिप्पणीहरू नियन्त्रण गरिन्छन्, र हामी कुनै पनि टिप्पणी सूचना बिना हटाउन सक्छौं। आफूले लेखेको कुराको जिम्मेवारी तपाईंकै हो।',
            ),
          ],
        },
        {
          heading: t('Our content', 'हाम्रो सामग्री'),
          body: [
            t(
              `News articles, photos, videos and other content on ${siteName('en')} belong to us or our reporters and partners. You may share links and short quotes with credit, but do not copy or republish full articles without written permission.`,
              `${siteName('np')} मा रहेका समाचार, तस्बिर, भिडियो र अन्य सामग्री हाम्रो वा हाम्रा रिपोर्टर र साझेदारको हो। श्रेय दिएर लिङ्क र छोटो अंश साझा गर्न सक्नुहुन्छ, तर लिखित अनुमति बिना पूरा समाचार प्रतिलिपि वा पुनः प्रकाशन नगर्नुहोस्।`,
            ),
          ],
        },
        {
          heading: t('Calendar, rashifal and advertisements', 'पात्रो, राशिफल र विज्ञापन'),
          body: [
            t(
              'Calendar dates and daily rashifal are provided for general information and entertainment. Advertisements are provided by third parties, and we are not responsible for their products or services.',
              'पात्रोका मिति र दैनिक राशिफल सामान्य जानकारी र मनोरञ्जनका लागि मात्र हुन्। विज्ञापनहरू तेस्रो पक्षका हुन्, र तिनका उत्पादन वा सेवाप्रति हामी जिम्मेवार छैनौं।',
            ),
          ],
        },
        {
          heading: t('Limitation of liability', 'दायित्वको सीमा'),
          body: [
            t(
              'We work to keep our reporting accurate and the site available, but the site is provided "as is" and we cannot guarantee it will always be error-free or uninterrupted.',
              'हामी समाचार सही र साइट उपलब्ध राख्न प्रयास गर्छौं, तर साइट "जस्तो छ त्यस्तै" उपलब्ध गराइन्छ र यो सधैं त्रुटिरहित वा निर्बाध हुने ग्यारेन्टी गर्न सक्दैनौं।',
            ),
          ],
        },
        {
          heading: t('Governing law, changes and contact', 'लागू कानून, परिवर्तन र सम्पर्क'),
          body: [
            t(
              `These terms are governed by the laws of Nepal. We may update them; the date above shows the latest version. Questions or corrections? Email ${email}.`,
              `यी सर्तहरू नेपालको कानूनअनुसार सञ्चालित हुन्छन्। हामी यिनलाई अद्यावधिक गर्न सक्छौं; माथिको मितिले पछिल्लो संस्करण देखाउँछ। प्रश्न वा सुधार भएमा ${email} मा इमेल गर्नुहोस्।`,
            ),
          ],
        },
      ]}
    />
  );
}
