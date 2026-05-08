import { Note, Label, NoteListFilters, PaginatedResponse } from '../types';
import {
  listNotesLocal,
  getNoteLocal,
  createNoteLocal,
  updateNoteLocal,
  softDeleteNoteLocal,
  restoreNoteLocal,
  permanentlyDeleteNoteLocal,
  pinNoteLocal,
  unpinNoteLocal,
  archiveNoteLocal,
  unarchiveNoteLocal,
  listLabelsLocal,
  createLabelLocal,
  updateLabelLocal,
  deleteLabelLocal,
  persistAttachmentFile,
  NoteWritePayload,
  NoteAttachmentInput,
  LabelWritePayload,
} from '../db/notesDb';

// Personal Notes & Labels — local-only, backed by expo-sqlite. The API surface
// mirrors the previous REST-based module so screens stay unchanged.
//
// Attachments are stored as copies inside the app's document directory and
// referenced by `file://` URI. There is no remote upload step.

export type { NoteWritePayload, NoteAttachmentInput, LabelWritePayload };

export async function listNotes(
  filters: NoteListFilters = {},
  _signal?: AbortSignal
): Promise<PaginatedResponse<Note>> {
  return listNotesLocal(filters);
}

export function getNote(id: number): Promise<Note> {
  return getNoteLocal(id);
}

export function createNote(payload: NoteWritePayload): Promise<Note> {
  return createNoteLocal(payload);
}

export function updateNote(id: number, patch: NoteWritePayload): Promise<Note> {
  return updateNoteLocal(id, patch);
}

/**
 * Soft-deletes a note (moves it to Trash). Use `permanentlyDeleteNote` for the
 * irreversible action from the Trash UI.
 */
export function deleteNote(id: number): Promise<void> {
  return softDeleteNoteLocal(id);
}

export function restoreNote(id: number): Promise<void> {
  return restoreNoteLocal(id);
}

export function permanentlyDeleteNote(id: number): Promise<void> {
  return permanentlyDeleteNoteLocal(id);
}

export function listTrash(
  filters: NoteListFilters = {},
  _signal?: AbortSignal
): Promise<PaginatedResponse<Note>> {
  return listNotesLocal({ ...filters, trashed: true });
}

export const pinNote = (id: number) => pinNoteLocal(id);
export const unpinNote = (id: number) => unpinNoteLocal(id);
export const archiveNote = (id: number) => archiveNoteLocal(id);
export const unarchiveNote = (id: number) => unarchiveNoteLocal(id);

export function listLabels(query?: { search?: string; perPage?: number }): Promise<Label[]> {
  return listLabelsLocal(query);
}

export function createLabel(payload: LabelWritePayload): Promise<Label> {
  return createLabelLocal(payload);
}

export function updateLabel(id: number, patch: Partial<LabelWritePayload>): Promise<Label> {
  return updateLabelLocal(id, patch);
}

export function deleteLabel(id: number): Promise<void> {
  return deleteLabelLocal(id);
}

/**
 * Copy a picked file (typically a cache URI from DocumentPicker) into the
 * app's persistent document directory and return the new local URI.
 */
export function persistAttachment(srcUri: string, originalName: string): string {
  return persistAttachmentFile(srcUri, originalName);
}
