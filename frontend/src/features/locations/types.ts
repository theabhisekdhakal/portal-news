// Mirrors backend/locations/serializers.py

export interface Province {
  id: number;
  name: string;
  name_np: string;
  code: string;
}

export interface District {
  id: number;
  province: number;
  name: string;
  name_np: string;
  code: string;
}

export type MunicipalityType = 'metropolitan' | 'sub_metropolitan' | 'municipality' | 'rural_municipality';

export interface Municipality {
  id: number;
  district: number;
  name: string;
  name_np: string;
  code: string;
  type: MunicipalityType;
  total_wards: number;
}

export interface Ward {
  id: number;
  municipality: number;
  ward_number: number;
}

/** A ward together with its full parent chain — see api.ts#getWardLocation. */
export interface WardLocation {
  ward: Ward;
  municipality: Municipality;
  district: District;
  province: Province;
}
