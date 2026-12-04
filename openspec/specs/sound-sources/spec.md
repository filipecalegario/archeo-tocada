# sound-sources Specification

## Purpose
Sources are the objects that make sound: the note from the original app, plus the sequencer, the string and the collision area that existed only in the 2014 sketches. Each one invites a different gesture.

## Requirements

### Requirement: Note
A note (1 by 1 cell) SHALL play one scale degree in the current key and scale while held. Velocity SHALL come from pen pressure when available, otherwise from how close the touch is to the center (center loudest). Sliding a held finger onto a neighboring note SHALL glide into it. Options SHALL include scale degree (1 to 8), octave (low, middle, high) and timbre; the face SHALL show the degree number and the note name.

#### Scenario: Center versus edge
- **WHEN** a note is pressed at its center and then at its edge
- **THEN** the center press is louder than the edge press

#### Scenario: Glide across a row of notes
- **WHEN** a finger presses one note and slides across adjacent notes without lifting
- **THEN** each note sounds in turn as the finger enters it

### Requirement: Sequencer belt
The sequencer (4 by 2 cells) SHALL be a belt of 16 steps and 8 pitch rows passing under a central trigger line; a piece on the belt SHALL play its row's scale degree when it crosses the trigger. Tapping the belt SHALL add or remove a piece and dragging a piece vertically SHALL change its row. Options SHALL include play or stop, reverse, double and half speed, randomize, clear and timbre.

#### Scenario: Add a piece
- **WHEN** a person taps an empty spot on the belt
- **THEN** a piece appears there and sounds once as feedback

### Requirement: Sequencer starts on the beat
The sequencer SHALL start stopped and play only when asked, through its play button, the space bar or its options. When asked to play it SHALL wait for the next beat of the shared clock and enter at the position that matches the bar, so step one always falls on the downbeat. Its button SHALL show a triangle when stopped, a blinking triangle while waiting, and a square with a ring pulsing on each beat while playing.

#### Scenario: Start on the beat
- **WHEN** the play button is pressed halfway through a beat
- **THEN** the button blinks until the next beat, the belt enters at the bar position for that beat, and pieces sound exactly on their steps

### Requirement: Sequencer scratching
Dragging the belt sideways SHALL scratch it, playing pieces as they cross the trigger. A fling SHALL carry momentum that decays, after which a playing belt SHALL ease back into the shared clock without running backwards.

#### Scenario: Scratch and recover
- **WHEN** a playing belt is dragged sideways and released
- **THEN** pieces sound as they cross the trigger during the drag, and afterwards the belt gradually returns to the shared clock

### Requirement: String
The string (3 by 1 cells) SHALL be plucked by pulling it with a finger and releasing it, or by pulling far enough that it slips; a finger crossing a slipped string again SHALL pluck it again, and one pull SHALL produce one pluck. A movable bridge SHALL bend the pitch of a ringing string while dragged and, on release, glide to the nearest fret of the current scale. Options SHALL include octave, material (nylon or steel) and timbre.

#### Scenario: Single pluck
- **WHEN** a person pulls the string past its slip point and keeps moving the finger on the same side
- **THEN** exactly one note sounds

#### Scenario: Bridge bend
- **WHEN** the string is ringing and the bridge is dragged
- **THEN** the pitch of the ringing note follows the bridge, and on release it settles on a scale fret

### Requirement: Collision area
The collision area (3 by 2 cells) SHALL contain triangles drifting in a viscous medium (vacuum, water or honey). When a triangle hits a wall or another triangle it SHALL play the scale degree of the vertex that hit, the three vertices forming a triad. Tapping empty space SHALL add a triangle, rubbing SHALL agitate nearby triangles, and triangles SHALL be grabbable and throwable.

#### Scenario: Agitate
- **WHEN** a finger rubs across the area
- **THEN** the triangles speed up and collide more often, producing more notes

### Requirement: Timbre per source
Every source SHALL have a selectable timbre among the timbres offered by the audio engine.

#### Scenario: Sequencer with drum timbre
- **WHEN** a sequencer's timbre is set to the pitched drum
- **THEN** its pieces play as pitched percussion
