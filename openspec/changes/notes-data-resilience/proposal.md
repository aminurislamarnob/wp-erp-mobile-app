# Change: notes-data-resilience

## Why

Personal notes live entirely on-device in SQLite (`src/db/notesDb.ts`) with attachments stored as file copies in the app's document directory. There is no backup path, no recovery from accidental deletion, no way to share a note out of the app, and no undo. A single uninstall, "Clear app data", device migration, or mistaken tap can permanently destroy a user's notes. This change closes the four highest-risk gaps in the local-only Notes feature.

## What Changes

- **Export & import.** Add a "Backup" action (NotesScreen header overflow + More screen entry) that produces a single archive file containing a JSON manifest (notes, labels, label-attachments) plus the raw attachment files. Add a matching import that restores into the current user's scope, deduping by stable `external_id`/checksum.
- **Soft delete + Trash segment.** Replace hard `deleteNote` with `soft_delete` (sets `deleted_at`). Add a fourth segment "Trash" on NotesScreen with Restore / Delete forever actions. Auto-purge soft-deleted rows older than 30 days on app launch.
- **Undo for destructive actions.** When a note is deleted (single or via swipe), archived, or trashed, show a toast with an Undo action (5s window) that reverts the mutation.
- **Share a note.** Add a Share icon on NoteDetailScreen that uses `expo-sharing` to share the note as plain text, as an `.html` file (rendered from `note.content`), and to share individual attachments. Selection happens via an action sheet.

## Impact

- **Affected specs:** `notes` (existing capability defined implicitly by current code; this change formalizes export/import, trash, share behaviors).
- **Affected code:**
  - `src/db/notesDb.ts` — new `deleted_at` column + migration; new `softDeleteNote`, `restoreNote`, `purgeExpiredTrash`, `exportAll`, `importAll` functions.
  - `src/api/notes.ts` — new wrappers; `deleteNote` becomes soft-delete; new `permanentlyDeleteNote`.
  - `src/screens/notes/NotesScreen.tsx` — Trash segment, header overflow with Backup/Restore, undo toast wiring.
  - `src/screens/notes/NoteDetailScreen.tsx` — Share action in header.
  - `src/screens/notes/utils.ts` — share/export helpers.
  - `src/components/Toast.tsx` — extend `useToast` to support an action button (Undo).
  - `src/screens/more/MoreScreen.tsx` — optional Backup entry under "My Notes".
  - `src/types/index.ts` — `Note.deleted_at`, export/import payload types.
- **New deps:** none required if we use a tar-like structure built on `expo-file-system`. If a real ZIP is desired, add `react-native-zip-archive` (native module — requires a dev/EAS build; not Expo Go compatible).
- **Risk:** medium. SQLite migration must preserve existing rows. Import must be idempotent and scoped to the current `user_id`. Delete semantics change app-wide.
