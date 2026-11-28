import 'server-only';

/** A place's display name in both site languages. */
export interface PlaceName {
  name: string; // Nepali (falls back to the English name where OpenStreetMap has no Nepali one)
  nameEn: string;
}

// Reverse geocoding from OpenStreetMap data, worldwide, no API keys:
//  - Photon (komoot) names the *city* ("London"), where Nominatim would name the borough
//    ("City of Westminster") — so it supplies the English name.
//  - Nominatim supplies the Nepali name (Photon has no Nepali), and is the English fallback.
// Both want light traffic and an identifying User-Agent. Callers pass coordinates rounded to
// ~1 km, so the per-URL cache below collapses nearby readers into few upstream requests. For
// heavy production traffic, swap this for a paid geocoder or self-hosted instances.
const PHOTON = 'https://photon.komoot.io/reverse';
const NOMINATIM = 'https://nominatim.openstreetmap.org/reverse';
const CACHE_SECONDS = 24 * 60 * 60;
const HEADERS = { 'User-Agent': 'news-portal-frontend/1.0 (weather place name)' };

const DEVANAGARI = /[ऀ-ॿ]/;
/** "पोखरा महानगरपालिका" → "पोखरा": the municipality type is noise in a one-line weather label. */
const MUNICIPALITY_SUFFIX = /\s*(उप)?(महा)?नगरपालिका$|\s*गाउँपालिका$/;

/** Most specific settlement-level field first — a ward or street would be too fine for a weather line. */
const ADDRESS_KEYS = ['city', 'town', 'village', 'municipality', 'suburb', 'city_district', 'county', 'state_district'] as const;

async function getJson<T>(url: URL): Promise<T | null> {
  try {
    const response = await fetch(url, { headers: HEADERS, next: { revalidate: CACHE_SECONDS }, signal: AbortSignal.timeout(4_000) });
    return response.ok ? ((await response.json()) as T) : null;
  } catch {
    return null;
  }
}

async function photonCity(latitude: number, longitude: number): Promise<string | null> {
  const url = new URL(PHOTON);
  url.searchParams.set('lat', String(latitude));
  url.searchParams.set('lon', String(longitude));
  url.searchParams.set('lang', 'en');
  const data = await getJson<{ features?: { properties?: Record<string, string> }[] }>(url);
  const p = data?.features?.[0]?.properties;
  if (!p) return null;
  // Photon puts the enclosing city in `city`; when the point *is* a city/town/village, that is `name`.
  if (p.city) return p.city;
  if (['city', 'town', 'village'].includes(p.type) && p.name) return p.name;
  return p.county ?? p.state ?? null;
}

async function nominatimAddress(latitude: number, longitude: number, language: 'ne' | 'en'): Promise<Record<string, string> | null> {
  const url = new URL(NOMINATIM);
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('lat', String(latitude));
  url.searchParams.set('lon', String(longitude));
  url.searchParams.set('zoom', '10');
  url.searchParams.set('accept-language', language);
  const data = await getJson<{ address?: Record<string, string> }>(url);
  return data?.address ?? null;
}

const settlement = (address: Record<string, string> | null): string | null => {
  if (!address) return null;
  for (const key of ADDRESS_KEYS) if (address[key]) return address[key];
  return null;
};

/**
 * The place at these coordinates in Nepali and English, or null if it can't be resolved.
 * Inside Nepal it is just the city ("Pokhara"); anywhere else the country is appended
 * ("London, United Kingdom"), since a bare town name is ambiguous worldwide.
 */
export async function reverseGeocode(latitude: number, longitude: number): Promise<PlaceName | null> {
  const [cityEn, addressEn, addressNp] = await Promise.all([
    photonCity(latitude, longitude),
    nominatimAddress(latitude, longitude, 'en'),
    nominatimAddress(latitude, longitude, 'ne'),
  ]);
  const cityNameEn = cityEn ?? settlement(addressEn);
  const nominatimNp = settlement(addressNp);
  // Only trust the Nepali lookup when it is actually Nepali; otherwise show the English name.
  const cityNameNp = nominatimNp && DEVANAGARI.test(nominatimNp) ? nominatimNp.replace(MUNICIPALITY_SUFFIX, '') || nominatimNp : cityNameEn;
  if (!cityNameNp || !cityNameEn) return null;

  const abroad = (addressEn?.country_code ?? addressNp?.country_code) !== 'np';
  const countryEn = addressEn?.country;
  const countryNp = addressNp?.country ?? countryEn;
  return {
    name: abroad && countryNp ? `${cityNameNp}, ${countryNp}` : cityNameNp,
    nameEn: abroad && countryEn ? `${cityNameEn}, ${countryEn}` : cityNameEn,
  };
}
