'use client';

import { useState, useTransition } from 'react';
import { Select } from '@/components/ui/Select';
import { fetchDistrictsAction, fetchMunicipalitiesAction, fetchWardsAction } from '@/features/locations/actions';
import type { District, Municipality, Province, Ward } from '@/features/locations/types';
import type { ScopeLevel } from '@/features/news/types';
import { pickBilingual, scopeLabel, toDevanagariDigits, type Lang } from '@/lib/format';

const SELECT_CLASS =
  'rounded-md border border-neutral-300 bg-white p-3 text-base disabled:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 dark:disabled:bg-neutral-800';
const LABEL_CLASS = 'flex flex-col gap-1 text-base font-medium text-neutral-700 dark:text-neutral-300';

/**
 * Province -> District -> Municipality -> Ward cascade for NewsForm's own
 * "Scope" section. It isn't its own form/Server Action — only the final `name="ward"` select
 * is wired up, so it submits as part of the article's own create/update.
 *
 * A `ward` FK is how `ward`, `district` AND `province` scoped stories rank
 * (see backend/news/selectors.py, which resolves district/province from the
 * ward's municipality chain). It's optional for every scope: a story saved
 * without one just doesn't get the local boost in readers' feeds.
 *
 * On an edit the cascade starts empty: leaving it untouched keeps the
 * article's saved ward (`currentWardLabel`).
 */
export function NewsLocationFields({
  provinces,
  scopeLevel,
  currentWardLabel,
  hint,
  lang = 'en',
  wardError,
}: {
  provinces: Province[];
  scopeLevel: ScopeLevel;
  currentWardLabel?: string;
  /** Replaces the scope-based help text, for reuse outside NewsForm. */
  hint?: string;
  /** The edition dashboard's language; the superadmin's forms stay English. */
  lang?: Lang;
  /** A server error for `ward`, shown under the Ward dropdown. */
  wardError?: string;
}) {
  const t = (en: string, np: string) => pickBilingual(en, np, lang);
  const placeName = (place: { name: string; name_np: string }) => pickBilingual(place.name, place.name_np, lang);
  const [, startTransition] = useTransition();
  const [districts, setDistricts] = useState<District[]>([]);
  const [municipalities, setMunicipalities] = useState<Municipality[]>([]);
  const [wards, setWards] = useState<Ward[]>([]);
  const [selectedProvince, setSelectedProvince] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState('');
  const [selectedMunicipality, setSelectedMunicipality] = useState('');
  const [selectedWard, setSelectedWard] = useState('');

  const needsWard = scopeLevel === 'ward' || scopeLevel === 'district' || scopeLevel === 'province';

  function onProvinceChange(provinceId: string) {
    setSelectedProvince(provinceId);
    setSelectedDistrict('');
    setSelectedMunicipality('');
    setDistricts([]);
    setMunicipalities([]);
    setWards([]);
    setSelectedWard('');
    if (!provinceId) return;
    startTransition(async () => {
      setDistricts(await fetchDistrictsAction(Number(provinceId)));
    });
  }

  function onDistrictChange(districtId: string) {
    setSelectedDistrict(districtId);
    setSelectedMunicipality('');
    setMunicipalities([]);
    setWards([]);
    setSelectedWard('');
    if (!districtId) return;
    startTransition(async () => {
      setMunicipalities(await fetchMunicipalitiesAction(Number(districtId)));
    });
  }

  function onMunicipalityChange(municipalityId: string) {
    setSelectedMunicipality(municipalityId);
    setWards([]);
    setSelectedWard('');
    if (!municipalityId) return;
    startTransition(async () => {
      setWards(await fetchWardsAction(Number(municipalityId)));
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {(hint || needsWard || currentWardLabel) && (
        <p className="text-sm text-neutral-500 dark:text-neutral-400">
          {hint ??
            (needsWard
              ? t(
                  `Optional — pick down to the ward that places this ${scopeLevel}-scoped story so it ranks higher for local readers.`,
                  `ऐच्छिक — ${scopeLabel(scopeLevel, lang)} दायराको यो समाचार कुन वडाको हो, त्यहाँसम्म छान्नुहोस्; त्यसले स्थानीय पाठकका लागि यसलाई माथि देखाउँछ।`,
                )
              : '')}
          {currentWardLabel
            ? t(
                ` Currently set to ${currentWardLabel}; re-select below to change it.`,
                ` हाल ${currentWardLabel} तोकिएको छ; बदल्न तल फेरि छान्नुहोस्।`,
              )
            : ''}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className={LABEL_CLASS}>
          {t('Province', 'प्रदेश')}
          <Select
            value={selectedProvince}
            onChange={onProvinceChange}
            placeholder={t('Select a province', 'प्रदेश छान्नुहोस्')}
            options={provinces.map((province) => ({ value: String(province.id), label: placeName(province) }))}
            className={SELECT_CLASS}
          />
        </label>

        <label className={LABEL_CLASS}>
          {t('District', 'जिल्ला')}
          <Select
            value={selectedDistrict}
            onChange={onDistrictChange}
            placeholder={districts.length === 0 ? t('Select a province first', 'पहिले प्रदेश छान्नुहोस्') : t('Select a district', 'जिल्ला छान्नुहोस्')}
            disabled={districts.length === 0}
            options={districts.map((district) => ({ value: String(district.id), label: placeName(district) }))}
            className={SELECT_CLASS}
          />
        </label>

        <label className={LABEL_CLASS}>
          {t('Municipality', 'स्थानीय तह')}
          <Select
            value={selectedMunicipality}
            onChange={onMunicipalityChange}
            placeholder={
              municipalities.length === 0 ? t('Select a district first', 'पहिले जिल्ला छान्नुहोस्') : t('Select a municipality', 'स्थानीय तह छान्नुहोस्')
            }
            disabled={municipalities.length === 0}
            options={municipalities.map((municipality) => ({ value: String(municipality.id), label: placeName(municipality) }))}
            className={SELECT_CLASS}
          />
        </label>

        <label className={LABEL_CLASS}>
          {t('Ward', 'वडा')}
          <Select
            name="ward"
            value={selectedWard}
            error={wardError}
            onChange={setSelectedWard}
            placeholder={wards.length === 0 ? t('Select a municipality first', 'पहिले स्थानीय तह छान्नुहोस्') : t('Select a ward', 'वडा छान्नुहोस्')}
            disabled={wards.length === 0}
            options={wards.map((ward) => ({
              value: String(ward.id),
              label: t(`Ward ${ward.ward_number}`, `वडा ${toDevanagariDigits(ward.ward_number)}`),
            }))}
            className={SELECT_CLASS}
          />
        </label>
      </div>
    </div>
  );
}
