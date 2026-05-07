# Spec Delta: notes (notes-polish)

## ADDED Requirements

### Requirement: Empty-state call to action
The system SHALL show a primary "Create your first note" button when the All segment has no notes and there is no active search or filter.

#### Scenario: First-time user on Notes
- **WHEN** a user with no notes opens the Notes screen with the All segment selected and no search/filter applied
- **THEN** the empty state shows a tappable "Create your first note" button
- **AND** tapping it opens the editor in create mode

### Requirement: Search match highlighting
The system SHALL visually highlight the substrings of card title and snippet that match the active search query.

#### Scenario: User types a query
- **WHEN** the user types a non-empty search term
- **THEN** every case-insensitive occurrence of that term in a card's title and snippet is rendered with a highlighted background

#### Scenario: Special characters in query
- **WHEN** the query contains regex metacharacters (e.g. `.`, `*`, `+`, `?`)
- **THEN** matches are computed against the literal string and the screen does not error

### Requirement: Duplicate a note
The system SHALL provide an action to duplicate an existing note, producing an independent copy of its content, labels, and attachments.

#### Scenario: User duplicates a note
- **WHEN** the user taps Duplicate on a note (from the row menu or detail header)
- **THEN** a new note is created with title "<original> (Copy)"
- **AND** content and label associations are copied
- **AND** attachment files are duplicated as new files so deleting one does not affect the other

### Requirement: Broader attachment file-type support
The editor SHALL accept image, PDF, Word, Excel, PowerPoint, plain-text, and CSV attachments.

#### Scenario: User attaches a Word document
- **WHEN** the user picks a `.docx` file in the editor
- **THEN** the file is accepted and persisted alongside the note

#### Scenario: Viewer renders the right icon
- **WHEN** a note containing a `.xlsx` attachment is opened
- **THEN** the file row shows a spreadsheet icon

### Requirement: Manual reorder of pinned notes
The system SHALL allow users to reorder pinned notes via drag-and-drop within the Pinned segment, and persist the order.

#### Scenario: User drags a pinned note
- **WHEN** the user drags a note in the Pinned segment to a new position
- **THEN** the new order is saved to `pin_order`
- **AND** the order is preserved across app restarts

#### Scenario: User unpins a note
- **WHEN** a note is unpinned
- **THEN** its `pin_order` is cleared and it returns to the All segment in the user-selected sort order

### Requirement: Swipe actions on note rows
The system SHALL expose Archive and Delete via swipe gestures on each note row, except while multi-select or pinned-reorder modes are active.

#### Scenario: User swipes a row to archive
- **WHEN** the user swipes left on a note in the All segment
- **THEN** an Archive action is revealed
- **AND** tapping it archives the note

#### Scenario: User swipes a row to delete
- **WHEN** the user swipes right on a note
- **THEN** a Delete action is revealed
- **AND** tapping it triggers the same confirmation (and undo, if available) as the long-press Delete
