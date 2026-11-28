import { apiFetch } from '@/lib/api-client';
import type { Paginated } from '@/types/api';
import type { District, Municipality, Province, Ward, WardLocation } from './types';

// Location hierarchy rarely changes — cache aggressively (revalidate daily).
const REVALIDATE_SECONDS = 60 * 60 * 24;
/** Every list here feeds a `<select>` that must show *all* of a parent's
 * children, so each asks for the backend's largest page rather than its
 * default of 10 (the biggest real case is ~33 wards in one municipality). */
const ALL = 100;

const cached = { next: { revalidate: REVALIDATE_SECONDS } };

export function listProvinces() {
  return apiFetch<Paginated<Province>>('locations/provinces/', {
    searchParams: { page_size: ALL },
    ...cached,
  });
}

export function listDistricts(provinceId?: number) {
  return apiFetch<Paginated<District>>('locations/districts/', {
    searchParams: { province: provinceId, page_size: ALL },
    ...cached,
  });
}

export function listMunicipalities(districtId?: number) {
  return apiFetch<Paginated<Municipality>>('locations/municipalities/', {
    searchParams: { district: districtId, page_size: ALL },
    ...cached,
  });
}

export function listWards(municipalityId?: number) {
  return apiFetch<Paginated<Ward>>('locations/wards/', {
    searchParams: { municipality: municipalityId, page_size: ALL },
    ...cached,
  });
}

/** A ward id resolved up its chain — ward -> municipality -> district ->
 * province — for showing a saved location as names instead of a bare id.
 * The API returns each level's parent as an id, so this walks one detail
 * call per level (all cached for a day). */
export async function getWardLocation(wardId: number): Promise<WardLocation> {
  const ward = await apiFetch<Ward>(`locations/wards/${wardId}/`, cached);
  const municipality = await apiFetch<Municipality>(`locations/municipalities/${ward.municipality}/`, cached);
  const district = await apiFetch<District>(`locations/districts/${municipality.district}/`, cached);
  const province = await apiFetch<Province>(`locations/provinces/${district.province}/`, cached);
  return { ward, municipality, district, province };
}
