import type { Edition } from './edition';
import { pickBilingual, siteName } from './format';

/**
 * Search/share descriptions for category pages. Django's Category has no
 * description field (backend/news/models.py), so they live here, keyed by
 * slug. Each Nepali-only slug (`rajniti`, `khelkud`) shares its English
 * twin's entry through `SLUG_ALIASES`. A category missing from the map gets
 * `fallbackDescription` — still unique per category because it names it.
 */
interface CategoryCopy {
  en: string;
  ne: string;
}

const DESCRIPTIONS: Record<string, CategoryCopy> = {
  politics: {
    en: 'Latest political news from Nepal — government, parties, parliament and elections.',
    ne: 'नेपालका ताजा राजनीतिक समाचार — सरकार, दल, संसद र निर्वाचन।',
  },
  national: {
    en: 'National news from across Nepal — all seven provinces, from Kathmandu to every district.',
    ne: 'देशभरका राष्ट्रिय समाचार — काठमाडौंदेखि सातै प्रदेश र हरेक जिल्लासम्म।',
  },
  business: {
    en: "Nepal's business and economy news — markets, banking, trade, budget and jobs.",
    ne: 'नेपालको अर्थ र वाणिज्य समाचार — बजार, बैंकिङ, व्यापार, बजेट र रोजगारी।',
  },
  society: {
    en: 'Society news from Nepal — communities, culture, festivals, education and everyday life.',
    ne: 'नेपालका समाज समाचार — समुदाय, संस्कृति, चाडपर्व, शिक्षा र दैनिक जीवन।',
  },
  world: {
    en: 'World news that matters to Nepal — South Asia, India, China, migrant workers and global affairs.',
    ne: 'नेपालसँग सरोकार राख्ने विश्व समाचार — दक्षिण एसिया, भारत, चीन, आप्रवासी कामदार र अन्तर्राष्ट्रिय मामिला।',
  },
  sports: {
    en: 'Sports news from Nepal and the world — cricket, football, the national teams and results.',
    ne: 'नेपाल र विश्वका खेलकुद समाचार — क्रिकेट, फुटबल, राष्ट्रिय टोली र नतिजा।',
  },
  entertainment: {
    en: 'Entertainment news from Nepal — films, music, celebrities, television and the arts.',
    ne: 'नेपाली मनोरञ्जन समाचार — चलचित्र, सङ्गीत, कलाकार, टेलिभिजन र कला।',
  },
  opinion: {
    en: 'Opinion and analysis on Nepal — columns, commentary and perspectives on the issues of the day.',
    ne: 'नेपालबारे विचार र विश्लेषण — स्तम्भ, टिप्पणी र समसामयिक विषयमा दृष्टिकोण।',
  },
  blog: {
    en: 'Blogs from Nepal — personal stories, travel, ideas and voices from readers and writers.',
    ne: 'नेपाली ब्लग — व्यक्तिगत कथा, यात्रा, विचार र पाठक तथा लेखकका आवाज।',
  },
  editorial: {
    en: 'Editorials from Nepali Awaz — our view on the news that shapes Nepal.',
    ne: 'नेपाली आवाजको सम्पादकीय — नेपाललाई आकार दिने समाचारमाथि हाम्रो धारणा।',
  },
  health: {
    en: 'Health news from Nepal — hospitals, public health, medicine and wellbeing.',
    ne: 'नेपालका स्वास्थ्य समाचार — अस्पताल, जनस्वास्थ्य, औषधि र सुस्वास्थ्य।',
  },
  education: {
    en: 'Education news from Nepal — schools, universities, exams, results and scholarships.',
    ne: 'नेपालका शिक्षा समाचार — विद्यालय, विश्वविद्यालय, परीक्षा, नतिजा र छात्रवृत्ति।',
  },
  technology: {
    en: 'Technology news for Nepal — telecom, internet, gadgets, startups and digital services.',
    ne: 'नेपालका प्रविधि समाचार — दूरसञ्चार, इन्टरनेट, ग्याजेट, स्टार्टअप र डिजिटल सेवा।',
  },
};

/** Nepali-edition slugs that predate the shared English ones (see the
 * article page's MORE_NEWS_ROWS) — the same section, so the same copy, and
 * each other's counterpart in the other edition. */
const SLUG_ALIASES: Record<string, string> = {
  rajniti: 'politics',
  khelkud: 'sports',
};

function canonicalSlug(slug: string): string {
  return SLUG_ALIASES[slug] ?? slug;
}

function fallbackDescription(name: string): CategoryCopy {
  return {
    en: `Latest ${name} news from Nepal and around the world on ${siteName('en')}.`,
    ne: `${siteName('np')} मा ${name} सम्बन्धी नेपाल र विश्वका ताजा समाचार।`,
  };
}

/** The category page's meta description, in the edition's language. `name`
 * is the category's name in that language. */
export function categoryDescription(slug: string, name: string, edition: Edition): string {
  const copy = DESCRIPTIONS[canonicalSlug(slug)] ?? fallbackDescription(name);
  return pickBilingual(copy.en, copy.ne, edition);
}

/** The category page's title (the site name is added by the title template). */
export function categoryTitle(name: string, edition: Edition): string {
  return pickBilingual(`${name} News`, `${name} समाचार`, edition);
}

/** Slugs the same section may have in the other edition — itself, plus its
 * alias twin — for hreflang between the two editions' category pages. */
export function counterpartSlugs(slug: string): string[] {
  const base = canonicalSlug(slug);
  const twins = Object.entries(SLUG_ALIASES)
    .filter(([, english]) => english === base)
    .map(([nepali]) => nepali);
  return [base, ...twins];
}
