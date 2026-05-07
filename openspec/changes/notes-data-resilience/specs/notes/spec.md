# Spec Delta: notes (notes-data-resilience)

## ADDED Requirements

### Requirement: Soft delete with Trash recovery
The system SHALL soft-delete notes by setting a `deleted_at` timestamp instead of removing the row, and provide a Trash segment from which users can restore or permanently delete a note.

#### Scenario: User deletes a note
- **WHEN** the user confirms deletion of a note from the list or detail screen
- **THEN** the note's `deleted_at` is set to the current ISO timestamp
- **AND** the note disappears from All / Pinned / Archived segments
- **AND** the note appears in the Trash segment

#### Scenario: User restores a note from Trash
- **WHEN** the user taps Restore on a trashed note
- **THEN** `deleted_at` is cleared
- **AND** the note returns to its prior segment (Pinned if pinned, Archived if archived, otherwise All)

#### Scenario: User permanently deletes a note
- **WHEN** the user taps "Delete forever" in Trash and confirms
- **THEN** the note row is removed from SQLite
- **AND** all associated attachment files are unlinked from the filesystem

#### Scenario: Auto-purge after 30 days
- **WHEN** the app opens the database for the first time in a session
- **THEN** notes whose `deleted_at` is older than 30 days are permanently deleted along with their attachment files

### Requirement: Undo for destructive actions
The system SHALL present an Undo affordance for at least 5 seconds after delete and archive actions, allowing the user to revert the change with a single tap.

#### Scenario: User undoes a delete
- **WHEN** the user deletes a note and taps Undo within 5 seconds
- **THEN** `deleted_at` is cleared and the note reappears in its prior list

#### Scenario: User undoes an archive
- **WHEN** the user archives a note and taps Undo within 5 seconds
- **THEN** the note's `archived` flag returns to false

### Requirement: Backup export
The system SHALL produce a single self-contained archive file representing all of the current user's notes, labels, and attachments in a documented format that can be shared via the OS share sheet.

#### Scenario: User exports a backup
- **WHEN** the user taps Backup from the Notes header overflow or More screen
- **THEN** the app generates an archive containing `manifest.json`, `notes.json`, `labels.json`, and an `attachments/` directory
- **AND** every note and label in the archive carries a stable `external_id`
- **AND** the OS share sheet opens with the archive attached

### Requirement: Backup import
The system SHALL restore notes, labels, and attachments from a previously-exported archive into the currently-authenticated user's scope, deduplicating by `external_id`.

#### Scenario: User imports a backup on a fresh install
- **WHEN** the user picks a `.notesbak` file via Restore from backup
- **THEN** the app inserts each note and label under the current `user_id` with new local ids
- **AND** attachment files are copied into the app's `notes-attachments/` directory and re-linked
- **AND** a summary toast reports counts of imported and skipped items

#### Scenario: Re-importing the same archive
- **WHEN** an archive whose entries already exist (matched by `external_id`) is imported
- **THEN** existing rows are preserved unchanged
- **AND** the summary reports those entries as skipped

### Requirement: Share a note
The system SHALL allow the user to share a note's contents and attachments to other apps via the OS share sheet.

#### Scenario: User shares a note as text
- **WHEN** the user taps Share on the detail screen and chooses "Share as text"
- **THEN** the app strips HTML from `note.content` and shares a `.txt` file via `expo-sharing`

#### Scenario: User shares a note as HTML
- **WHEN** the user chooses "Share as HTML"
- **THEN** the app wraps `note.content` in a minimal HTML document and shares the `.html` file

#### Scenario: User shares an attachment
- **WHEN** the user chooses "Share attachment…" and selects one
- **THEN** the app shares the existing local file URI directly without copying

## MODIFIED Requirements

### Requirement: Note deletion
Note deletion SHALL be reversible by default. Hard removal happens only via Trash → "Delete forever" or via the 30-day auto-purge.

#### Scenario: Delete from list
- **WHEN** the user confirms delete on a note in any non-Trash segment
- **THEN** the action results in a soft delete (sets `deleted_at`), not a row removal
