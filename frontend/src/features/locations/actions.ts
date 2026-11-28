'use server';

import { listDistricts, listMunicipalities, listWards } from './api';

/** Cascading lookups, called directly from the NewsLocationFields client component
 * (a client-side transition, not a form submit — see Next.js Server Actions
 * guide "invoke ... from an event handler ... wrapped in startTransition"). */
export async function fetchDistrictsAction(provinceId: number) {
  const { results } = await listDistricts(provinceId);
  return results;
}

export async function fetchMunicipalitiesAction(districtId: number) {
  const { results } = await listMunicipalities(districtId);
  return results;
}

export async function fetchWardsAction(municipalityId: number) {
  const { results } = await listWards(municipalityId);
  return results;
}
