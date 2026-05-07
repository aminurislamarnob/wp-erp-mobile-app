# Tasks: notes-polish

## 1. Empty-state CTA

- [ ] 1.1 In `NotesScreen.tsx#ListEmptyComponent`, when `segment === 'all'` and no `debouncedSearch` and no `activeFilterCount`, render a primary button "Create your first note" that calls `navigation.navigate('NoteEditor')`.
- [ ] 1.2 Keep the existing copy for the filtered/search-empty/segment-empty cases.

## 2. Search highlight

- [ ] 2.1 Add a `highlightMatch(text, query)` helper in `src/screens/notes/utils.ts` that returns an array of `{ text, match }` segments (case-insensitive, escaping regex metacharacters).
- [ ] 2.2 In `renderItem`, render title and snippet by mapping over the segments; wrap matches in a `<Text>` with a highlight background style.
- [ ] 2.3 Skip highlighting when `debouncedSearch` is empty (fast path).

## 3. Duplicate note

- [ ] 3.1 Add `duplicateNote(id)` to `notesDb.ts` — single transaction that copies the note row (new ids, `(Copy)` suffix on title), copies attachment file URIs into a freshly-named file, re-attaches labels.
- [ ] 3.2 Wrap in `src/api/notes.ts`.
- [ ] 3.3 Add a "Duplicate" entry to the row long-press menu in `NotesScreen.tsx` (above Delete).
- [ ] 3.4 Add a Duplicate icon to `NoteDetailScreen.tsx` header actions.
- [ ] 3.5 After duplication, navigate to the new note's editor (or detail, depending on whether immediate edit is desired — pick one consistent behavior).

## 4. Broaden attachment types

- [ ] 4.1 In `NoteEditorScreen.tsx`, change `DocumentPicker.getDocumentAsync({ type })` to include: `image/*`, `application/pdf`, `application/msword`, `application/vnd.openxmlformats-officedocument.wordprocessingml.document`, `application/vnd.ms-excel`, `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, `application/vnd.ms-powerpoint`, `application/vnd.openxmlformats-officedocument.presentationml.presentation`, `text/plain`, `text/csv`.
- [ ] 4.2 Extend `fileIcon(mime)` to return appropriate Feather icons (`file-text` for word/txt/csv, `grid` for spreadsheets, `tv` for slides, `file` fallback).
- [ ] 4.3 Verify viewer attachment row in `NoteDetailScreen.tsx` chooses the right icon for new MIME types.

## 5. Manual pinned reorder

- [ ] 5.1 Add `pin_order INTEGER NULL` column to `notes` in `notesDb.ts` migration; default to `id` when row is pinned without an explicit order.
- [ ] 5.2 Update list sort: `ORDER BY pinned DESC, CASE WHEN pinned THEN pin_order END ASC, <user-sort>`.
- [ ] 5.3 Add `reorderPinned(orderedIds: number[])` that bulk-updates `pin_order` in a single transaction.
- [ ] 5.4 Replace the `FlatList` of pinned notes with `react-native-draggable-flatlist` (or similar) only when `segment === 'pinned'`. Other segments keep `FlatList`.
- [ ] 5.5 On drag-end, call `reorderPinned` with the new order.
- [ ] 5.6 When a note is unpinned, clear its `pin_order`.

## 6. Swipe actions

- [ ] 6.1 Wrap each card with `Swipeable` from `react-native-gesture-handler`.
- [ ] 6.2 Right-action (swipe-left): Archive (or Unarchive when in Archived segment).
- [ ] 6.3 Left-action (swipe-right): Delete (with the same confirmation/undo flow that single-note delete uses).
- [ ] 6.4 Disable swipe actions while in selection mode (if notes-productivity has shipped) and while in pinned-reorder mode.

## 7. QA

- [ ] 7.1 Empty state: fresh user → "Create your first note" button visible and works.
- [ ] 7.2 Search highlight: type a query; verify case-insensitive match highlighted in title and snippet; special chars (`. * + ?`) don't crash.
- [ ] 7.3 Duplicate: creates an exact copy with `(Copy)` suffix; original unchanged; attachments are independent files (deleting one doesn't affect the other).
- [ ] 7.4 Attachment types: pick a .docx, .xlsx, .txt; verify they save, render with correct icons, and open via system viewer when tapped.
- [ ] 7.5 Pinned reorder: drag the 3rd pinned note to position 1; close and reopen app; order persists.
- [ ] 7.6 Swipe: archive via swipe-left; delete via swipe-right; both paths confirm and respect undo.
