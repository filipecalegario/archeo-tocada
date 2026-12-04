# modulation-links Specification

## Purpose
Modulation in Tocada is spatial: a modulator affects a sound source simply by touching it on the grid, and the side where it touches decides what it changes. This keeps the 2014 rule from PlayScene.swift and makes it visible.

## Requirements

### Requirement: Side decides the parameter
When a modulator shares an edge with a source, the system SHALL link them, and the side of the source that the modulator touches SHALL select the parameter: top controls volume, bottom controls pitch, left controls space (reverb send) and right controls brightness (low pass filter).

#### Scenario: Slider to the right of a sequencer
- **WHEN** a slider is placed touching the right edge of a sequencer
- **THEN** moving the slider changes the sequencer's brightness

### Requirement: Default parameter values
A source with no modulator on a side SHALL use a default for that parameter: volume 0.85, centered pitch (no shift), space 0.18 and brightness 0.86 on a 0 to 1 scale.

#### Scenario: Lone note
- **WHEN** a note has no neighbors
- **THEN** it plays at the default volume, pitch, space and brightness

### Requirement: Several modulators on one side
When more than one modulator touches the same side of a source, the parameter SHALL be the average of their contributions.

#### Scenario: Two modulators under a wide source
- **WHEN** two modulators touch the bottom edge of the same source
- **THEN** the pitch shift is the average of both

### Requirement: Pitch range by modulator kind
Modulators that rest in the middle (slider and spring) SHALL bend pitch both up and down; modulators that rest at zero (wheel, thermal, goo) SHALL only raise it. The default range SHALL be one octave each way for the slider and up to one octave for the zero-resting modulators. The spring SHALL default to a vibrato range of 0.6 semitone each way, selectable up to a whole tone, a fifth or an octave.

#### Scenario: Spring as vibrato
- **WHEN** a spring under a note is plucked and oscillates
- **THEN** the note's pitch wavers by at most 0.6 semitone each way by default

### Requirement: Live parameter updates
Parameter changes SHALL apply continuously to sounds that are already playing, including pitch shifts on ringing voices.

#### Scenario: Bending a held note
- **WHEN** a note is held and the slider under it is moved
- **THEN** the sounding note glides in pitch while still held

### Requirement: Visible links
Every link SHALL be shown as a small label straddling the gap between the two objects, naming the parameter and showing its current value as a bar.

#### Scenario: Link appears on placement
- **WHEN** a modulator is dropped next to a source
- **THEN** a label naming the parameter appears on their shared edge
