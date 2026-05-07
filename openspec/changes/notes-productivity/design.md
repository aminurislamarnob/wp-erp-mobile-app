# Design: notes-productivity

## Selection mode

`NotesScreen` adds `selectionMode: boolean` and `selectedIds: Set<number>` state. Long-press on a card enters selection mode and adds that card. Subsequent taps toggle selection (instead of opening detail). Hardware/back gesture exits selection mode first before navigating away.

`AppHeader` is replaced by an inline contextual header when `selectionMode` is true: shows count, Select-all toggle, and an action row (pin/unpin/archive/delete/label). Pin/archive use majority-state to decide whether the action pins or unpins.

Bulk DB ops live in `notesDb.ts` as transactions: `bulkSetPinned(ids, pinned)`, `bulkSetArchived(ids, archived)`, `bulkSoftDelete(ids)`, `bulkAttachLabel(ids, labelId)`, `bulkDetachLabel(ids, labelId)`.

## Sort

Sort key is one of `'updated_desc' | 'updated_asc' | 'created_desc' | 'created_asc' | 'title_asc' | 'title_desc'`. Persisted to `SecureStore` under `notes.sort.<userId>`. The list query in `notesDb.ts#listNotes` accepts a `sort` arg and produces the right `ORDER BY` (with pinned-first always preserved by a leading `pinned DESC`).

UI: a small "↕" button beside the segment row opens a bottom-sheet (or a simple Alert.alert action sheet) with the six options.

## Reminders

Schema: `reminder_at TEXT NULL`, `reminder_notification_id TEXT NULL` on `notes`.

`expo-notifications` is initialized in `App.tsx`:
- `Notifications.setNotificationHandler` to show alerts in foreground.
- Android: create channel `notes-reminders` with default importance.
- Permission requested on first reminder schedule, not at app start.

`notesReminders.ts`:
- `scheduleReminder(noteId, when, title)` → returns notification id; persists to row.
- `cancelReminder(noteId)` → cancels by stored id.
- `snoozeReminder(noteId, minutes)` → cancel + reschedule.

When a reminder fires, the notification's `data.noteId` allows tapping to deep-link to detail. We add a navigation listener for cold-start notifications in `AppNavigator`.

UI:
- Editor: "Set reminder" row opens a date+time picker.
- Detail: a reminder chip with Snooze / Clear actions when present.
- List card: small bell icon + relative time when `reminder_at` is in the future.

## Checklist support in editor

`react-native-pell-rich-editor` exposes `actions.checkboxList`. Add it to the `RichToolbar` actions array in `NoteEditorScreen.tsx`. The output HTML uses `<ul data-checked="false">` style or `<input type="checkbox">` depending on the editor — we'll inspect at implementation time and write CSS in `HtmlViewer` accordingly.

`HtmlViewer` CSS additions:
- `input[type="checkbox"] { margin-right: 6px; }`
- `ul[data-checked]` lists rendered with custom bullet replaced by ☐ / ☑.
- Make checkboxes non-interactive in detail (`pointer-events: none`); editing checked-state happens only in the editor.

## Permissions / build implications

`expo-notifications` for *scheduled local notifications on iOS* requires a custom dev build (not Expo Go). Document this in the proposal so QA expects to test on a dev/EAS preview build.
