# Tasks: notes-productivity

## 1. Bulk actions

- [ ] 1.1 Add `selectionMode` and `selectedIds: Set<number>` state in `NotesScreen.tsx`.
- [ ] 1.2 On long-press: enter selection mode and add the note id; on tap while in selection mode: toggle id.
- [ ] 1.3 Replace `AppHeader` with a contextual header when `selectionMode` is true (count, Select-all toggle, Cancel).
- [ ] 1.4 Render an action bar with Pin/Unpin, Archive/Unarchive, Delete, Apply-label icons.
- [ ] 1.5 Add `bulkSetPinned`, `bulkSetArchived`, `bulkSoftDelete`, `bulkAttachLabel`, `bulkDetachLabel` to `notesDb.ts` (single transaction each).
- [ ] 1.6 Wrap each in `src/api/notes.ts`; reuse soft-delete from notes-data-resilience if shipped, otherwise fall back to current `deleteNote`.
- [ ] 1.7 Apply-label opens a label multi-select sheet reusing `LabelManagerScreen` data.
- [ ] 1.8 Hardware back / gesture: exit selection mode if active, otherwise let navigation handle it.

## 2. Sort

- [ ] 2.1 Add a `SortKey` type and helper `sqlOrderBy(sort)` in `notesDb.ts`.
- [ ] 2.2 Extend `listNotes` filter signature with optional `sort: SortKey`; default `'updated_desc'`. Always prepend `pinned DESC`.
- [ ] 2.3 Add `getStoredSort(userId)` / `setStoredSort(userId, sort)` helpers around `SecureStore` (key `notes.sort.<userId>`).
- [ ] 2.4 Add a sort button to `NotesScreen.tsx` (next to filter); on tap show an Alert.alert action sheet with the six options.
- [ ] 2.5 Reload the list when sort changes.

## 3. Reminders

- [ ] 3.1 `npx expo install expo-notifications` and update `app.json` plugins.
- [ ] 3.2 Add `reminder_at TEXT NULL` and `reminder_notification_id TEXT NULL` columns + migration in `notesDb.ts`.
- [ ] 3.3 Set `Notifications.setNotificationHandler` and create Android channel `notes-reminders` in `App.tsx`.
- [ ] 3.4 Create `src/services/notesReminders.ts` with `scheduleReminder`, `cancelReminder`, `snoozeReminder`.
- [ ] 3.5 Request permission lazily on first reminder set; surface a clear error toast if denied.
- [ ] 3.6 Editor: add a "Set reminder" row beneath the title; open a date+time picker (`@react-native-community/datetimepicker` if not already a dep).
- [ ] 3.7 Detail: render a reminder chip with the upcoming time, a Snooze menu (15m / 1h / Tomorrow 9 AM), and Clear.
- [ ] 3.8 List card: render a bell icon + relative time when `reminder_at` is set and in the future.
- [ ] 3.9 Tap-on-notification deep-link: register a `Notifications.addNotificationResponseReceivedListener` in `AppNavigator.tsx`; navigate to `Notes → NoteDetail` with the noteId from `data`.
- [ ] 3.10 Cold-start: on launch read `getLastNotificationResponseAsync` and route to the same destination.
- [ ] 3.11 Cancel the scheduled notification when its note is permanently deleted.

## 4. Checklist support in editor

- [ ] 4.1 Add `actions.checkboxList` to the `RichToolbar` `actions` array in `NoteEditorScreen.tsx`.
- [ ] 4.2 Inspect the actual HTML emitted (depends on pell version) and write CSS in `HtmlViewer.tsx` to render checked/unchecked items correctly.
- [ ] 4.3 Add `input[type="checkbox"]` and `ul[data-checked]` styles; make them non-interactive in viewer.
- [ ] 4.4 Verify list snippet rendering still works (strip-html should leave readable text for checklist items).

## 5. QA

- [ ] 5.1 Bulk: select 5 notes; pin majority-unpinned → all become pinned; reverse it; verify single transaction.
- [ ] 5.2 Bulk delete: removes from list and routes to Trash (or hard-deletes if data-resilience hasn't shipped).
- [ ] 5.3 Sort: switch among all six options; verify pinned-first always preserved; verify persisted across app restart and per-user.
- [ ] 5.4 Reminder: set 1-min-from-now reminder; lock device; verify notification fires; tap → opens correct note.
- [ ] 5.5 Reminder snooze: snooze 15m; verify reschedule.
- [ ] 5.6 Reminder permission denied: verify graceful toast; reminder is not scheduled and `reminder_at` is not persisted.
- [ ] 5.7 Checklist: create checklist in editor; close; reopen detail; render shows ☐ / ☑ correctly.
- [ ] 5.8 Test on a dev build (Expo Go's iOS scheduled-notification limitations).
