# workbench Specification

## Purpose
The workbench is the single surface where people place sound objects and play them. There is no separate edit mode: arranging and playing happen on the same live grid, so exploration is never interrupted.

## Requirements

### Requirement: Grid stage
The workbench SHALL be a fixed grid of 16 columns by 9 rows of square cells, scaled to fit the window while keeping its proportions and drawn sharply on high density displays. Every object SHALL occupy a whole number of cells, and two objects SHALL NOT overlap.

#### Scenario: Window resize
- **WHEN** the browser window changes size
- **THEN** the whole grid stays visible and keeps its aspect ratio, and objects keep their cell positions

### Requirement: Audio wake gesture
Before audio is allowed by the browser, the workbench SHALL show a dimmed overlay inviting the person to touch anywhere, and the first touch SHALL start the audio engine.

#### Scenario: First touch
- **WHEN** the page has loaded and the person touches or clicks anywhere on the workbench
- **THEN** the overlay disappears, audio starts and a short confirmation message appears

### Requirement: Multitouch playing
The workbench SHALL track every pointer independently, so several fingers can play different objects, or the same object, at the same time. A press that starts on an object's body SHALL be delivered to that object as press, move and release events in the object's local coordinates.

#### Scenario: Two fingers on two objects
- **WHEN** one finger holds a note while another finger drags a slider
- **THEN** both objects respond at the same time without interfering

### Requirement: Moving objects by the grip
Every object SHALL have a small grip cube at its top left corner. Dragging the grip SHALL lift the object (with a longer shadow) and show a footprint of the target cells; releasing it SHALL snap it to the nearest valid cell position, or return it to where it was if the target is occupied or outside the grid.

#### Scenario: Valid drop
- **WHEN** a person drags an object by its grip and releases it over free cells
- **THEN** the object snaps into those cells and its modulation links are recomputed

#### Scenario: Blocked drop
- **WHEN** a person releases an object over cells taken by another object
- **THEN** the object returns to its previous position

### Requirement: Drawer
A drawer along the bottom edge SHALL list every object type, grouped into the family that makes sound and the family that moves (modulators), each with a drawn miniature. Dragging a miniature onto the workbench SHALL add a new object there; tapping it without dragging, or activating it from the keyboard, SHALL add the object to the free position nearest the center. Dropping an object from the workbench onto the drawer SHALL remove it.

#### Scenario: Add by drag
- **WHEN** a person drags the spring miniature onto free cells and releases it
- **THEN** a new spring appears in those cells

#### Scenario: No room
- **WHEN** a person taps a miniature and no free position fits the object
- **THEN** nothing is added and a message says there is no room on the workbench

#### Scenario: Put back
- **WHEN** a person drags an object by its grip over the drawer
- **THEN** the drawer shows that releasing will store it, and releasing removes the object from the workbench

### Requirement: Object options
Each object SHALL expose its options (for example scale degree, octave, timbre, stiffness, medium) in a popover that opens with a double tap or a long press on the grip, or a right click on the object. The popover SHALL also offer to put the object back in the drawer, and SHALL close with Escape or a click outside it.

#### Scenario: Change a note's timbre
- **WHEN** a person right clicks a note and picks another timbre in the popover
- **THEN** the note plays with the new timbre from its next press and the change is saved

### Requirement: Press feedback
Objects SHALL respond visually to touch: pressed parts sink into their shadow, and played sources emit an expanding ripple on the workbench.

#### Scenario: Pressing a note
- **WHEN** a note is held
- **THEN** its block sinks while held and a ripple spreads from the touch point

### Requirement: In-place help
A help toggle (button, `?` or `/` key) SHALL annotate one object of each type on the workbench with a short handwritten-style hint placed where it does not cover other objects or hints, and SHALL draw a small diagram of the four modulation sides in a free area.

#### Scenario: Toggle help
- **WHEN** a person presses the help button
- **THEN** hints appear next to the objects without overlapping each other, and pressing it again or Escape hides them

### Requirement: Empty workbench invitation
When the workbench has no objects, it SHALL show a hint pointing to the drawer.

#### Scenario: Last object removed
- **WHEN** the last object is put back in the drawer
- **THEN** a message invites the person to drag objects from the drawer
