# Design: notes-data-resilience

## Storage migration

Add nullable `deleted_at TEXT` column to `notes`. Migration in `notesDb.ts#migrate` runs an `ALTER TABLE notes ADD COLUMN deleted_at TEXT` guarded by a `PRAGMA table_info(notes)` check so re-runs are no-ops.

All existing list queries get `AND deleted_at IS NULL` unless segment is `trash`. Trash query: `WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC`.

Auto-purge: on `getDb()` first-open per session, run `DELETE FROM notes WHERE deleted_at IS NOT NULL AND deleted_at < datetime('now', '-30 days')`. Cascade-delete attachment files in the same call by reading their URIs first and unlinking via `expo-file-system`.

## Export format

A single `.notesbak` file (really a tar built with a small TS tar writer over `expo-file-system`, or simply a renamed ZIP if we adopt `react-native-zip-archive`). Layout:

```
manifest.json        // schema version, exported_at, user_id (informational), counts
notes.json           // [{id, title, content, pinned, archived, deleted_at, created_at, updated_at, label_external_ids, attachments:[{external_id, filename, mime_type, size}]}]
labels.json          // [{external_id, name, color, description, created_at, updated_at}]
attachments/<external_id>.<ext>
```

`external_id` is a UUID generated at export time (or persisted on the row when first exported). The local `id` is never exported — import always allocates new local ids and dedupes by `external_id`. Re-importing an already-imported file is a no-op.

Decision: start with the tar/manifest approach using only `expo-file-system` to keep Expo Go compatibility. Reassess if we need streamed compression for large libraries.

## Import semantics

- Per-user: rows always inserted under the currently-authenticated `user_id`.
- Conflict policy: if a label/note with the same `external_id` already exists for the user, skip (do not overwrite). Surface a toast: "Imported X notes (Y skipped as duplicates)".
- Attachments: copy file from archive into the app's `notes-attachments/` directory, generate a fresh local URI, link to the inserted note row.

## Undo toast

Extend `Toast` component with an optional `action: { label: string; onPress: () => void }`. The toast remains visible 5s; tapping the action reverts and dismisses. For delete-from-list: optimistic remove + soft-delete + undo restores. For move-to-trash from detail: navigate back, then surface toast on the list screen via a navigation param `pendingUndo`.

## Share

Detail screen header gets a `share-2` icon. Tap → action sheet:
1. Share as text (strip HTML, write to a temp `.txt`, `Sharing.shareAsync`).
2. Share as HTML (write `note.content` wrapped in a minimal `<html>` doc to a temp `.html`, share).
3. Share attachment… (opens nested action sheet listing attachments).

Use the `expo-file-system`'s `cacheDirectory` for temp share files; no cleanup needed, OS purges.
