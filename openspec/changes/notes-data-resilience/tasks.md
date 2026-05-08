# Tasks: notes-data-resilience

## 1. Schema & data layer

- [x] 1.1 Add `deleted_at TEXT NULL` column to `notes` in `src/db/notesDb.ts` migration (idempotent via `PRAGMA table_info` check).
- [x] 1.2 Add `external_id TEXT` columns to `notes` and `labels` (UUID, generated lazily on first export).
- [x] 1.3 Update all list/get/count SQL in `notesDb.ts` to exclude soft-deleted rows by default; add explicit `includeTrashed`/`onlyTrashed` switches.
- [x] 1.4 Implement `softDeleteNote(id)`, `restoreNote(id)`, `permanentlyDeleteNote(id)`, `listTrash(filters)`, `purgeExpiredTrash()` in `notesDb.ts`.
- [x] 1.5 Run `purgeExpiredTrash()` once per session inside `getDb()` first-open.
- [x] 1.6 Update `src/api/notes.ts`: `deleteNote` → soft delete; add `restoreNote`, `permanentlyDeleteNote`, `listTrash`.
- [x] 1.7 Add `Note.deleted_at`, `Note.external_id`, `Label.external_id` to `src/types/index.ts`.

## 2. Trash UI

- [x] 2.1 Add `'trash'` to the `Segment` union in `NotesScreen.tsx`; render a fourth segment button.
- [x] 2.2 When segment is `trash`, render Restore + Delete-forever actions in row long-press menu (replacing Pin/Archive/Delete).
- [x] 2.3 Add an empty state for Trash ("Trash is empty") and an info hint ("Items in Trash are deleted after 30 days").
- [x] 2.4 Update filter chip behavior so labels/date filters apply within Trash too.

## 3. Undo toast

- [x] 3.1 Extend `Toast` types in `src/components/Toast.tsx` with optional `action: { label, onPress }`; render an inline button. _(Implemented as a separate `snackbar` channel on the same provider so the existing modal-style API is unchanged.)_
- [x] 3.2 Wire `handleDelete` in `NotesScreen.tsx` to soft-delete + show "Note moved to Trash · Undo".
- [x] 3.3 Wire `handleArchive` to show "Archived · Undo".
- [x] 3.4 In `NoteDetailScreen.tsx`, after delete/archive: navigate back with `route.params.pendingUndo` and surface the toast on the list.

## 4. Export

- [x] 4.1 Add `src/services/notesBackup.ts` with `exportAll(): Promise<string>` (returns file URI).
- [x] 4.2 Generate `external_id` for any note/label that lacks one before export; persist back into SQLite.
- [x] 4.3 Build the backup payload. _(Implementation note: chose a single self-contained JSON file with base64-inlined attachments instead of tar/zip, keeping Expo Go compatibility — no native zip module required. Format documented inline in `notesBackup.ts` and via the `NotesBackupFile` type.)_
- [x] 4.4 Add a header overflow on `NotesScreen.tsx` ("⋯") with a "Backup" entry; on tap call `exportAll()` then `Sharing.shareAsync(fileUri)`.
- [x] 4.5 Add a "Backup notes" item in `MoreScreen.tsx` that triggers the same flow (no navigation).

## 5. Import

- [x] 5.1 Implement `importAll(fileUri): Promise<ImportSummary>` in `src/services/notesBackup.ts`. Read manifest, validate schema version, dedupe by `external_id`, insert rows, copy attachment files into `notes-attachments/`.
- [x] 5.2 Add a "Restore from backup" entry in the NotesScreen header overflow; pick file via `DocumentPicker.getDocumentAsync`.
- [x] 5.3 Show a confirm dialog before importing; show summary toast after.
- [x] 5.4 Reload the list and labels after a successful import.

## 6. Share from detail

- [x] 6.1 Add a `share-2` button to `NoteDetailScreen.tsx` header actions row.
- [x] 6.2 On tap, show an action sheet with: Share as text · Share as HTML · Share attachment… (only if attachments exist) · Cancel.
- [x] 6.3 Implement `shareAsText(note)`: strip HTML, write `.txt` in `cacheDirectory`, call `Sharing.shareAsync`.
- [x] 6.4 Implement `shareAsHtml(note)`: wrap `note.content` in a minimal HTML doc, write `.html`, share.
- [x] 6.5 Implement `shareAttachment(att)`: pass the existing local `file://` URI directly to `Sharing.shareAsync`.

## 7. QA

- [ ] 7.1 Migration: open app on an install with existing notes; verify schema upgrades and rows preserved.
- [ ] 7.2 Soft delete: delete from list & detail; confirm row appears in Trash with correct `deleted_at`.
- [ ] 7.3 Undo: tap Undo on delete and archive within 5s; verify revert.
- [ ] 7.4 Auto-purge: temporarily set threshold to 1 minute; verify expired rows + attachment files are removed.
- [ ] 7.5 Export → Import round trip on the same device (with deduping); on a fresh install (full restore).
- [ ] 7.6 Share: share text, HTML, and image/PDF attachments to Mail, Drive, and another note app; confirm files arrive intact.
- [ ] 7.7 Verify per-user scoping: log in as user A, export; log in as user B on same device, import — rows land under user B and don't leak across.
