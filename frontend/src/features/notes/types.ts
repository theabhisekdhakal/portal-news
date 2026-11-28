// Mirrors backend/notes/serializers.py

export interface NotePayload {
  title: string;
  body: string;
  /** AD date (YYYY-MM-DD) the note is pinned to on the calendar, or null. */
  date: string | null;
}

export interface Note extends NotePayload {
  id: number;
  created_at: string;
  updated_at: string;
}
