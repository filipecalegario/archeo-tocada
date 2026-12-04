# musical-context Specification

## Purpose
Key, scale and tempo are shared by the whole workbench, so every object speaks the same musical language and time-based objects stay together.

## Requirements

### Requirement: Key and scale
The top bar SHALL let people choose the tonic (any of the 12 pitch classes) and the scale among major, minor, dorian, mixolydian, major pentatonic, minor pentatonic and whole tone. Scale degrees beyond the scale's length SHALL continue into the next octave. Changes SHALL apply to every object immediately.

#### Scenario: Switch scale
- **WHEN** the scale is changed from major to minor pentatonic
- **THEN** notes, sequencer rows, string frets and collision triads all map to the new scale

### Requirement: Tempo
The top bar SHALL let people set the tempo between 40 and 220 beats per minute.

#### Scenario: Out of range tempo
- **WHEN** a person types 300 in the tempo field
- **THEN** the tempo is set to 220

### Requirement: Shared beat clock
The workbench SHALL keep one beat clock used by every time-based feature, with bars of 4 beats. Changing the tempo SHALL NOT make the clock jump: the current beat position is kept and only the rate changes.

#### Scenario: Tempo change while playing
- **WHEN** the tempo is changed while a sequencer plays
- **THEN** the sequencer continues from where it was at the new speed, still aligned to the clock
