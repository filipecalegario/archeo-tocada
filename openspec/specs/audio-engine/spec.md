# audio-engine Specification

## Purpose
All sound is produced in the browser with the Web Audio API, combining the 24 original Tocada samples with synthesized timbres, and routed so that each source can be shaped by its modulators.

## Requirements

### Requirement: Timbres
The engine SHALL offer five timbres: the original Tocada samples (C3 to B4, transposed by playback rate for other pitches), an FM bell, a plucked string (Karplus-Strong), a sustained wind (detuned sawtooths that sound while held) and a pitched drum. The timbres SHALL be balanced to similar perceived loudness.

#### Scenario: Same note, different timbres
- **WHEN** the same pitch is played at the same velocity with each timbre
- **THEN** each timbre sounds and their levels are within a few decibels of each other

#### Scenario: Samples not loaded yet
- **WHEN** a sample timbre is requested before the samples finish loading
- **THEN** the note still sounds using a synthesized fallback

### Requirement: Channel per source
Each source SHALL have its own channel with a low pass filter (brightness), a gain (volume) and a send to a shared reverb (space). Pitch SHALL be applied to each live voice of that source.

#### Scenario: Brightness on one source only
- **WHEN** the brightness of one sequencer is lowered
- **THEN** only that sequencer gets darker and other sources are unaffected

### Requirement: Master chain
All channels SHALL be mixed through a compressor and a master gain to the output, with a level meter available to the interface.

#### Scenario: Many notes at once
- **WHEN** many sources play loud notes together
- **THEN** the output is compressed instead of clipping harshly

### Requirement: Voice limit
The engine SHALL cap simultaneous voices (56) by releasing the oldest ones, so dense playing does not overload the device.

#### Scenario: Voice flood
- **WHEN** more than 56 voices are requested
- **THEN** the oldest voices fade out quickly and the new ones play

### Requirement: Breathing logo
The extrusion depth of the logo in the top bar SHALL follow the output level, so the logo visibly breathes with the sound.

#### Scenario: Loud passage
- **WHEN** the workbench plays loudly
- **THEN** the logo's graphite extrusion grows deeper and shrinks back when it is quiet
