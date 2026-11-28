import { API_BASE_URL } from './config';
import type { ApiEnvelope } from '@/types/api';

/** Thrown for any non-2xx response or a malformed envelope. `payload` carries
 * the DRF error body (validation errors, `{detail: "..."}`, etc.) as-is so
 * callers can render field-level messages. */
export class ApiError extends Error {
  status: number;
  payload: unknown;

  constructor(message: string, status: number, payload: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
  }
}

/** The first human-readable message in a DRF error body — `{detail: "..."}`,
 * `{field: ["..."]}` or `{non_field_errors: ["..."]}` — prefixed with the
 * field name when there is one, so a form can show *why* Django rejected a
 * write instead of a generic failure. Falls back to `fallback` for anything
 * else (network failure, non-JSON 500 page, ...). */
export function apiErrorMessage(error: unknown, fallback: string): string {
  if (!(error instanceof ApiError) || !error.payload || typeof error.payload !== 'object') return fallback;

  for (const [field, value] of Object.entries(error.payload)) {
    const message = Array.isArray(value) ? value[0] : value;
    if (typeof message !== 'string' || !message) continue;
    return field === 'detail' || field === 'non_field_errors' ? message : `${field}: ${message}`;
  }
  return fallback;
}

/** Per-field messages from a DRF validation error (`{field: ["..."]}`), the
 * first one per field — for forms that show an error under the field itself.
 * `detail` / `non_field_errors` aren't about one field and are left to
 * `apiErrorMessage`. Empty for anything that isn't a field-level error. */
export function apiFieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError) || !error.payload || typeof error.payload !== 'object') return {};

  const fields: Record<string, string> = {};
  for (const [field, value] of Object.entries(error.payload)) {
    if (field === 'detail' || field === 'non_field_errors' || field === 'code') continue;
    const message = Array.isArray(value) ? value[0] : value;
    if (typeof message === 'string' && message) fields[field] = message;
  }
  return fields;
}

/**
 * A Django `ImageField`/`FileField` only accepts a real uploaded file
 * (multipart), never JSON. Most writes carry no file, so this only switches a
 * payload to `FormData` when one is actually present; everything else keeps
 * going through `apiFetch` as plain JSON.
 *
 * In the multipart form: `undefined` is omitted (leave unchanged), `null`
 * becomes an empty value (DRF reads that as "clear this nullable field"), and
 * booleans are always spelled out — DRF treats a *missing* boolean in a
 * multipart body as an unticked checkbox (`false`), not as the model default.
 */
export function toRequestBody<T extends object>(payload: T): T | FormData {
  const entries = Object.entries(payload);
  const isFile = (value: unknown) => value instanceof File;
  if (!entries.some(([, value]) => isFile(value) || (Array.isArray(value) && value.some(isFile)))) return payload;

  const formData = new FormData();
  for (const [key, value] of entries) {
    if (value === undefined) continue;
    for (const item of Array.isArray(value) ? value : [value]) {
      formData.append(key, item instanceof File ? item : item === null ? '' : String(item));
    }
  }
  return formData;
}

type SearchParamValue = string | number | boolean | undefined | null;

export interface ApiFetchOptions extends Omit<RequestInit, 'body'> {
  /** Raw JWT (no "Bearer " prefix) — attached as `Authorization: Bearer <token>` when present. */
  accessToken?: string;
  searchParams?: Record<string, SearchParamValue>;
  /** Pass a plain object and it will be JSON.stringify'd; pass a string/FormData/undefined to send as-is. */
  body?: unknown;
}

function buildUrl(path: string, searchParams?: ApiFetchOptions['searchParams']): string {
  const url = new URL(`${API_BASE_URL}/${path.replace(/^\/+/, '')}`);
  if (searchParams) {
    for (const [key, value] of Object.entries(searchParams)) {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

/**
 * Typed fetch wrapper around the Django `/api/v1/` JSON API. Always call this
 * from server-side code (Server Components, Route Handlers, Server Actions) —
 * see ARCHITECTURE.md §3 for why the browser never calls Django directly.
 */
export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const { accessToken, searchParams, headers, body, ...rest } = options;

  // FormData (file uploads, e.g. news cover_image which is a Django ImageField
  // and can't be sent as JSON) must NOT get a Content-Type set here — fetch
  // needs to generate its own multipart boundary from the FormData itself.
  const isFormData = body instanceof FormData;
  const requestBody = isFormData || typeof body === 'string' || body === undefined ? body : JSON.stringify(body);

  const response = await fetch(buildUrl(path, searchParams), {
    ...rest,
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...headers,
    },
    body: requestBody,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const envelope = (await response.json().catch(() => null)) as ApiEnvelope<T> | null;

  if (!response.ok || envelope === null || envelope.success === false) {
    const errorPayload = envelope && envelope.success === false ? envelope.error : null;
    const message =
      errorPayload && typeof errorPayload === 'object'
        ? JSON.stringify(errorPayload)
        : (response.statusText || 'Request failed');
    throw new ApiError(message, response.status, errorPayload);
  }

  return envelope.data;
}
