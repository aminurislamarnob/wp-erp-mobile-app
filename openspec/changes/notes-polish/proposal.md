# Change: notes-polish

## Why

A handful of small UX gaps in the Notes feature add friction without blocking any workflow. They're individually minor but collectively raise the perceived quality bar: an unhelpful empty state, no visual feedback on search matches, no quick-duplicate action, a narrow attachment whitelist, no manual reorder for pinned notes, and no swipe gestures on rows. This change lands all six as a single batch.

## What Changes

- **Empty-state CTA.** When the list is empty (and no filters/search active), render a primary "Create your first note" button that opens the editor.
- **Search highlight.** Highlight matched substrings in card title and snippet on `NotesScreen` (case-insensitive).
- **Duplicate note.** Add a Duplicate action in the row long-press menu and the detail header that creates a new note with `(Copy)` appended to the title, copies content, labels, and attachment files.
- **Broaden attachment types.** Extend `DocumentPicker` MIME whitelist to include doc/docx, xls/xlsx, ppt/pptx, txt, csv. Update file-row icons in editor and detail to reflect the new types.
- **Manual pinned reorder.** Allow drag-and-drop reordering of pinned notes (only within the pinned group). Persist via a new `pin_order INTEGER` column.
- **Swipe actions.** Swipe-left on a note row reveals Archive (or Unarchive in Archived); swipe-right reveals Delete.

## Impact

- **Affected specs:** `notes`.
- **Affected code:**
  - `src/screens/notes/NotesScreen.tsx` — empty CTA, search highlight, swipe actions, drag handle for pinned, duplicate menu entry.
  - `src/screens/notes/NoteDetailScreen.tsx` — Duplicate button in header.
  - `src/screens/notes/NoteEditorScreen.tsx` — extended `DocumentPicker` types.
  - `src/api/notes.ts` — `duplicateNote(id)`, `reorderPinned(orderedIds)`.
  - `src/db/notesDb.ts` — `pin_order INTEGER` column + migration; sort uses it within pinned segment; `duplicateNote` transaction; `reorderPinned` UPDATE batch.
  - `src/components/HtmlViewer.tsx` — none (existing CSS already handles generic file types since this is just the picker whitelist).
- **New deps:** `react-native-gesture-handler` and `react-native-reanimated` may already be present (verify); `react-native-draggable-flatlist` for drag-reorder.
- **Risk:** low. Each item is isolated and reversible.
