# Spec Delta: notes (notes-productivity)

## ADDED Requirements

### Requirement: Multi-note selection and bulk actions
The system SHALL allow the user to select multiple notes and apply pin/unpin, archive/unarchive, delete, and label-apply actions to the selection in a single operation.

#### Scenario: User enters selection mode
- **WHEN** the user long-presses a note card
- **THEN** the screen enters selection mode and that note is selected
- **AND** the header switches to a contextual selection bar showing the count

#### Scenario: User toggles a selection
- **WHEN** the user taps a note card while in selection mode
- **THEN** that note's selection state toggles
- **AND** the count updates

#### Scenario: User exits selection mode
- **WHEN** the user taps Cancel or presses the system back button while in selection mode
- **THEN** the screen exits selection mode without navigating away

#### Scenario: User bulk-pins notes
- **WHEN** the user selects N notes (some pinned, some not) and taps Pin
- **THEN** all selected notes become pinned in a single transaction
- **AND** the action toggles to Unpin if all selected notes are already pinned

#### Scenario: User bulk-applies a label
- **WHEN** the user selects multiple notes and applies a label via the label sheet
- **THEN** the label is added to every selected note that did not already have it

### Requirement: User-selectable sort order
The system SHALL provide six sort options for the notes list (Updated desc/asc, Created desc/asc, Title A→Z / Z→A) and SHALL persist the choice per user.

#### Scenario: User changes sort
- **WHEN** the user picks a sort option from the sort menu
- **THEN** the list reorders accordingly while preserving pinned-first ordering
- **AND** the choice is stored in `SecureStore` keyed by `user_id`

#### Scenario: Sort persists across launches
- **WHEN** the user reopens the app
- **THEN** the previously-selected sort is applied to the list

### Requirement: Note reminders via local notification
The system SHALL allow the user to attach an optional date-time reminder to a note and SHALL fire an OS local notification at that time.

#### Scenario: User sets a reminder
- **WHEN** the user picks a future date and time from the editor's reminder row
- **THEN** the app requests notification permission if not granted
- **AND** schedules a local notification via `expo-notifications`
- **AND** persists `reminder_at` and `reminder_notification_id` on the note

#### Scenario: User taps a reminder notification
- **WHEN** the OS notification fires and the user taps it
- **THEN** the app opens the corresponding note's detail screen

#### Scenario: User snoozes a reminder
- **WHEN** the user picks a snooze option (15m / 1h / Tomorrow 9 AM)
- **THEN** the existing notification is cancelled and a new one is scheduled at the new time

#### Scenario: User clears a reminder
- **WHEN** the user taps Clear on the reminder chip
- **THEN** the notification is cancelled and `reminder_at` becomes null

#### Scenario: Permission denied
- **WHEN** the OS denies notification permission
- **THEN** the app surfaces an error toast
- **AND** does not persist `reminder_at`

### Requirement: Checklist content in notes
The system SHALL allow users to insert checklist (checkbox list) items in the editor and SHALL render them correctly in the read-only viewer.

#### Scenario: User inserts a checklist
- **WHEN** the user taps the checklist toolbar action in the editor
- **THEN** subsequent lines become check-boxed items that the user can tick on/off in the editor

#### Scenario: Viewer renders checklist
- **WHEN** a note containing a checklist is opened in detail
- **THEN** `HtmlViewer` displays each item with ☐ for unchecked and ☑ for checked
- **AND** the items are not interactive in the viewer
