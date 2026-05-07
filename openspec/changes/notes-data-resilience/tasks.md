# Tasks: notes-data-resilience

## 1. Schema & data layer

- [ ] 1.1 Add `deleted_at TEXT NULL` column to `notes` in `src/db/notesDb.ts` migration (idempotent via `PRAGMA table_info` check).
- [ ] 1.2 Add `external_id TEXT` columns to `notes` and `labels` (UUID, generated lazily on first export).
- [ ] 1.3 Update all list/get/count SQL in `notesDb.ts` to exclude soft-deleted rows by default; add explicit `includeTrashed`/`onlyTrashed` switches.
- [ ] 1.4 Implement `softDeleteNote(id)`, `restoreNote(id)`, `permanentlyDeleteNote(id)`, `listTrash(filters)`, `purgeExpiredTrash()` in `notesDb.ts`.
- [ ] 1.5 Run `purgeExpiredTrash()` once per session inside `getDb()` first-open.
- [ ] 1.6 Update `src/api/notes.ts`: `deleteNote` → soft delete; add `restoreNote`, `permanentlyDeleteNote`, `listTrash`.
- [ ] 1.7 Add `Note.deleted_at`, `Note.external_id`, `Label.external_id` to `src/types/index.ts`.

## 2. Trash UI

- [ ] 2.1 Add `'trash'` to the `Segment` union in `NotesScreen.tsx`; render a fourth segment button.
- [ ] 2.2 When segment is `trash`, render Restore + Delete-forever actions in row long-press menu (replacing Pin/Archive/Delete).
- [ ] 2.3 Add an empty state for Trash ("Trash is empty") and an info hint ("Items in Trash are deleted after 30 days").
- [ ] 2.4 Update filter chip behavior so labels/date filters apply within Trash too.

## 3. Undo toast

- [ ] 3.1 Extend `Toast` types in `src/components/Toast.tsx` with optional `action: { label, onPress }`; render an inline button.
- [ ] 3.2 Wire `handleDelete` in `NotesScreen.tsx` to soft-delete + show "Note moved to Trash · Undo".
- [ ] 3.3 Wire `handleArchive` to show "Archived · Undo".
- [ ] 3.4 In `NoteDetailScreen.tsx`, after delete/archive: navigate back with `route.params.pendingUndo` and surface the toast on the list.

## 4. Export

- [ ] 4.1 Add `src/services/notesBackup.ts` with `exportAll(): Promise<string>` (returns file URI).
- [ ] 4.2 Generate `external_id` for any note/label that lacks one before export; persist back into SQLite.
- [ ] 4.3 Build the archive layout (`manifest.json`, `notes.json`, `labels.json`, `attachments/`) under `cacheDirectory/notes-export-<timestamp>/`, then tar/zip into a single file.
- [ ] 4.4 Add a header overflow on `NotesScreen.tsx` ("⋯") with a "Backup" entry; on tap call `exportAll()` then `Sharing.shareAsync(fileUri)`.
- [ ] 4.5 Add a "Backup notes" item under My Notes in `MoreScreen.tsx` that triggers the same flow (no navigation).

## 5. Import

- [ ] 5.1 Implement `importAll(fileUri): Promise<{imported, skipped}>` in `src/services/notesBackup.ts`. Read manifest, validate schema version, dedupe by `external_id`, insert rows, copy attachment files into `notes-attachments/`.
- [ ] 5.2 Add a "Restore from backup" entry in the NotesScreen header overflow; pick file via `DocumentPicker.getDocumentAsync({ type: ['application/octet-stream', '*/*'] })`.
- [ ] 5.3 Show a confirm dialog before importing; show summary toast after.
- [ ] 5.4 Reload the list and labels after a successful import.

## 6. Share from detail

- [ ] 6.1 Add a `share-2` button to `NoteDetailScreen.tsx` header actions row.
- [ ] 6.2 On tap, show an action sheet with: Share as text · Share as HTML · Share attachment… (only if attachments exist) · Cancel.
- [ ] 6.3 Implement `shareAsText(note)`: strip HTML, write `.txt` in `cacheDirectory`, call `Sharing.shareAsync`.
- [ ] 6.4 Implement `shareAsHtml(note)`: wrap `note.content` in a minimal HTML doc, write `.html`, share.
- [ ] 6.5 Implement `shareAttachment(att)`: pass the existing local `file://` URI directly to `Sharing.shareAsync`.

## 7. QA

- [ ] 7.1 Migration: open app on an install with existing notes; verify schema upgrades and rows preserved.
- [ ] 7.2 Soft delete: delete from list & detail; confirm row appears in Trash with correct `deleted_at`.
- [ ] 7.3 Undo: tap Undo on delete and archive within 5s; verify revert.
- [ ] 7.4 Auto-purge: temporarily set threshold to 1 minute; verify expired rows + attachment files are removed.
- [ ] 7.5 Export → Import round trip on the same device (with deduping); on a fresh install (full restore).
- [ ] 7.6 Share: share text, HTML, and image/PDF attachments to Mail, Drive, and another note app; confirm files arrive intact.
- [ ] 7.7 Verify per-user scoping: log in as user A, export; log in as user B on same device, import — rows land under user B and don't leak across.
