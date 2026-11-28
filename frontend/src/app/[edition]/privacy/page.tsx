import { LegalPage } from "@/components/legal/LegalPage";
import { getBranding } from "@/features/feedback/branding";
import { pickBilingual, siteName } from "@/lib/format";
import type { Edition } from "@/lib/edition";
import { getSession } from "@/lib/session";

export const metadata = { title: "Privacy Policy" };

export default async function PrivacyPage({ params }: { params: Promise<{ edition: Edition }> }) {
  const { email } = await getBranding();
  const { edition } = await params;
  const { lang } = await getSession(edition);
  const t = (en: string, np: string) => pickBilingual(en, np, lang);

  return (
    <LegalPage
      lang={lang}
      edition={edition}
      eyebrow={t('Privacy Policy', 'गोपनीयता नीति')}
      title={t('How we handle your information', 'हामी तपाईंको जानकारी कसरी प्रयोग गर्छौं')}
      updated={t('Last updated: 29 October 2026', 'अन्तिम अद्यावधिक: २०८३ कार्तिक १२')}
      intro={t(
        `This policy explains what information ${siteName('en')} collects when you read news, create an account or contact us, and how we use it.`,
        `तपाईंले समाचार पढ्दा, खाता बनाउँदा वा हामीलाई सम्पर्क गर्दा ${siteName('np')} ले कुन जानकारी सङ्कलन गर्छ र त्यसलाई कसरी प्रयोग गर्छ भन्ने कुरा यो नीतिले बताउँछ।`,
      )}
      sections={[
        {
          heading: t('Information we collect', 'हामीले सङ्कलन गर्ने जानकारी'),
          body: [
            t(
              'Account details: when you register, we store your name, email address and a securely hashed password. If you choose "Continue with Google", we receive your name, email address and Google account ID from Google — never your Google password.',
              'खाता विवरण: दर्ता गर्दा हामी तपाईंको नाम, इमेल ठेगाना र सुरक्षित रूपमा ह्यास गरिएको पासवर्ड राख्छौं। "Google बाट जारी राख्नुहोस्" रोज्नुभएमा Google बाट तपाईंको नाम, इमेल ठेगाना र Google खाता ID मात्र प्राप्त हुन्छ — तपाईंको Google पासवर्ड कहिल्यै होइन।',
            ),
            t(
              'Location preference: the ward you choose so we can show local news first. We do not track your precise location in the background.',
              'स्थान प्राथमिकता: स्थानीय समाचार पहिले देखाउन तपाईंले रोज्नुभएको वडा। हामी पृष्ठभूमिमा तपाईंको सटीक स्थान ट्र्याक गर्दैनौं।',
            ),
            t(
              'Content you send us: comments you post on articles and messages sent through the feedback form.',
              'तपाईंले पठाउनुभएको सामग्री: समाचारमा लेख्नुभएका टिप्पणी र प्रतिक्रिया फारमबाट पठाइएका सन्देश।',
            ),
            t(
              'Usage data: basic information such as pages viewed and clicks on advertisements, used in aggregate to measure readership and ad performance.',
              'प्रयोग विवरण: हेरिएका पृष्ठ र विज्ञापनमा गरिएका क्लिक जस्ता आधारभूत जानकारी, जुन पाठक सङ्ख्या र विज्ञापनको प्रभाव मापन गर्न समग्र रूपमा प्रयोग हुन्छ।',
            ),
          ],
        },
        {
          heading: t('Cookies', 'कुकीहरू'),
          body: [
            t(
              'We use cookies that are needed for the site to work: secure login cookies that keep you signed in (they cannot be read by scripts on the page), and cookies that remember your ward, theme and time-format settings. We do not use cookies to sell your data.',
              'साइट चलाउन आवश्यक कुकीहरू मात्र प्रयोग गर्छौं: तपाईंलाई लग इन राखिराख्ने सुरक्षित कुकी (पृष्ठका स्क्रिप्टले पढ्न सक्दैनन्), र तपाईंको वडा, थिम र समय ढाँचा सम्झने कुकी। तपाईंको डाटा बेच्न हामी कुकी प्रयोग गर्दैनौं।',
            ),
          ],
        },
        {
          heading: t('How we use your information', 'हामी जानकारी कसरी प्रयोग गर्छौं'),
          body: [
            t(
              'To run your account, show news relevant to your area, publish your comments, respond to your feedback, keep the site secure and improve our service. We do not sell your personal information.',
              'तपाईंको खाता चलाउन, तपाईंको क्षेत्रसँग सम्बन्धित समाचार देखाउन, टिप्पणी प्रकाशित गर्न, प्रतिक्रियाको जवाफ दिन, साइट सुरक्षित राख्न र सेवा सुधार गर्न। हामी तपाईंको व्यक्तिगत जानकारी बेच्दैनौं।',
            ),
          ],
        },
        {
          heading: t('Sharing', 'जानकारी आदानप्रदान'),
          body: [
            t(
              'We share information only with service providers that help us run the site (such as hosting and Google sign-in), or when required by the laws of Nepal. Comments you post and your display name are public.',
              'साइट सञ्चालनमा सहयोग गर्ने सेवा प्रदायक (जस्तै होस्टिङ र Google साइन-इन) सँग मात्र, वा नेपालको कानूनले माग गरेमा मात्र जानकारी साझा गर्छौं। तपाईंले लेखेका टिप्पणी र तपाईंको नाम सार्वजनिक हुन्छन्।',
            ),
          ],
        },
        {
          heading: t('Your choices', 'तपाईंका विकल्पहरू'),
          body: [
            t(
              `You can update your name and ward from your account settings, log out at any time, or ask us to delete your account by writing to ${email}.`,
              `तपाईं खाता सेटिङबाट नाम र वडा परिवर्तन गर्न, जुनसुकै बेला लग आउट गर्न, वा ${email} मा लेखेर खाता मेटाउन अनुरोध गर्न सक्नुहुन्छ।`,
            ),
          ],
        },
        {
          heading: t('Changes and contact', 'परिवर्तन र सम्पर्क'),
          body: [
            t(
              `We may update this policy; the date above shows the latest version. Questions? Email ${email}.`,
              `हामी यो नीति अद्यावधिक गर्न सक्छौं; माथिको मितिले पछिल्लो संस्करण देखाउँछ। प्रश्न भएमा ${email} मा इमेल गर्नुहोस्।`,
            ),
          ],
        },
      ]}
    />
  );
}
