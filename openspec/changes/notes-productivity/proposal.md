# Change: notes-productivity

## Why

The Notes feature works for single-note edits but lacks the everyday-productivity affordances users expect from a notes app. Common operations (deleting many at once, sorting by recency, getting reminded of an actionable note, building a checklist) are either missing or require repetitive single-note interactions. This change adds the four most-requested productivity features without changing data ownership (still local-only, per-user).

## What Changes

- **Bulk actions.** Long-press a note to enter selection mode. The header switches to a contextual selection bar with Select-all, Pin/Unpin, Archive/Unarchive, Delete, and Apply-label actions that operate on the multi-selection.
- **Sort options.** Add a sort menu on NotesScreen (Updated desc/asc, Created desc/asc, Title A→Z / Z→A). Persist the user's choice in `expo-secure-store`, scoped per `user_id`.
- **Reminders.** Add an optional `reminder_at` to a note. Schedule a local notification via `expo-notifications`. Show a chip on the card and a row in detail; allow Snooze (15 min / 1 hr / tomorrow 9 AM) and Clear.
- **Checklist support.** Wire `react-native-pell-rich-editor`'s `actions.checkboxList` into the toolbar. Ensure `HtmlViewer` renders `<input type="checkbox">` in a clean, non-interactive style suitable for read mode.

## Impact

- **Affected specs:** `notes`.
- **Affected code:**
  - `src/screens/notes/NotesScreen.tsx` — selection-mode UI, sort menu, reminder chips on cards.
  - `src/screens/notes/NoteEditorScreen.tsx` — checkbox toolbar action, reminder picker.
  - `src/screens/notes/NoteDetailScreen.tsx` — reminder row, snooze/clear.
  - `src/db/notesDb.ts` — `reminder_at` column + migration; bulk update helpers.
  - `src/api/notes.ts` — `bulkUpdate`, `setReminder`, `clearReminder` wrappers.
  - `src/services/notesReminders.ts` (new) — schedule/cancel/snooze via `expo-notifications`.
  - `src/components/HtmlViewer.tsx` — CSS for checkboxes.
  - `App.tsx` — request notification permissions on first reminder set; register notification handler.
- **New deps:** `expo-notifications` (Expo SDK module, requires a dev build; not Expo Go for scheduled local notifications on iOS).
- **Risk:** medium. `expo-notifications` permissions and Android channel setup must be handled. Selection-mode interactions need careful state management to avoid surprising back-button behavior.
