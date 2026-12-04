# scenes-and-sharing Specification

## Purpose
People leave with ideas: four scenes capture states of the workbench to jump between, the workbench survives reloads, and a link carries the whole workbench to someone else.

## Requirements

### Requirement: Four scene slots
The four cubes beside the logo SHALL be scene slots (the original SavedStateManager). Clicking an empty slot SHALL store the current state; clicking a filled slot SHALL recall it; a long press or a Shift click SHALL overwrite it. Keys 1 to 4 SHALL recall and Shift with 1 to 4 SHALL store. The current scene SHALL be marked.

#### Scenario: Store and recall
- **WHEN** a person stores scene 1, changes things, and presses 1
- **THEN** the stored state comes back and cube 1 is marked as the current scene

### Requirement: Scene contents
A scene SHALL hold the state of every object (values, positions of moving parts, sequencer pieces and whether it plays), not the layout. Values that move continuously, such as the slider, SHALL glide to the stored value on recall, and a sequencer stored while playing SHALL restart on the next beat.

#### Scenario: Slider glides back
- **WHEN** a scene is recalled after the slider was moved
- **THEN** the slider glides to the stored value instead of jumping

#### Scenario: Recall a playing sequencer
- **WHEN** a scene stored while a sequencer played is recalled with the sequencer stopped
- **THEN** the sequencer starts again on the next beat

### Requirement: Autosave
The workbench (layout, object options, key, scale, tempo and scenes) SHALL be saved in the browser's local storage shortly after each change and restored on the next visit. With nothing saved, a starter workbench in A minor pentatonic at 92 bpm SHALL be loaded, with its sequencer stopped.

#### Scenario: Reload
- **WHEN** a person rearranges objects and reloads the page
- **THEN** the same arrangement and options come back

### Requirement: Share link
The link button SHALL copy to the clipboard a URL whose fragment holds the whole workbench, compressed. Opening such a URL SHALL load that workbench, save it locally and clean the address bar. If the clipboard is unavailable, the URL SHALL be placed in the address bar instead.

#### Scenario: Round trip
- **WHEN** a person copies the link and someone opens it
- **THEN** they get the same objects, options, key, scale, tempo and scenes
