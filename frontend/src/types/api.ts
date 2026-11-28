/**
 * Every Django response is wrapped by `common.renderers.EnvelopeJSONRenderer`
 * on the backend: { success: true, data } or { success: false, error }.
 * `apiFetch` (see src/lib/api-client.ts) unwraps this envelope, so feature
 * modules work with plain `data` shapes and never see `success`/`error`.
 */
export interface ApiEnvelopeSuccess<T> {
  success: true;
  data: T;
}

export interface ApiEnvelopeError {
  success: false;
  error: unknown;
}

export type ApiEnvelope<T> = ApiEnvelopeSuccess<T> | ApiEnvelopeError;

/** Shape returned by `common.pagination.StandardPagination` for every list endpoint. */
export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}
