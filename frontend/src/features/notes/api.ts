import { apiFetch } from '@/lib/api-client';
import type { Paginated } from '@/types/api';
import type { Note, NotePayload } from './types';

/** GET /notes/ — the logged-in reader's own notes, most recently edited first.
 * `date` (AD, YYYY-MM-DD) narrows it to the notes pinned to that calendar day. */
export function listNotes(accessToken: string, params: { page?: number; date?: string } = {}) {
  return apiFetch<Paginated<Note>>('notes/', { accessToken, searchParams: params, cache: 'no-store' });
}

export function getNote(id: number, accessToken: string) {
  return apiFetch<Note>(`notes/${id}/`, { accessToken, cache: 'no-store' });
}

export function createNote(payload: NotePayload, accessToken: string) {
  return apiFetch<Note>('notes/', { method: 'POST', body: payload, accessToken, cache: 'no-store' });
}

export function updateNote(id: number, payload: NotePayload, accessToken: string) {
  return apiFetch<Note>(`notes/${id}/`, { method: 'PATCH', body: payload, accessToken, cache: 'no-store' });
}

export function deleteNote(id: number, accessToken: string) {
  return apiFetch<void>(`notes/${id}/`, { method: 'DELETE', accessToken, cache: 'no-store' });
}
