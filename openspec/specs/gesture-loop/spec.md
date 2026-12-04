# gesture-loop Specification

## Purpose
The gesture loop records what people do on the workbench (not the sound) and replays it with ghost fingers, so a phrase played on any object keeps playing while the person adds more on top.

## Requirements

### Requirement: Arm, record and close
The loop button (or the `L` key) SHALL arm the loop; recording SHALL start with the next press on an object; pressing the button again SHALL close the loop and start replaying it; pressing it while it plays SHALL erase it and release any ghost finger still down. Arming and closing without any press SHALL leave the loop empty.

#### Scenario: Record a phrase
- **WHEN** a person arms the loop, taps three notes and closes it
- **THEN** the three taps replay in a cycle with the same timing

### Requirement: Beat-anchored timing
The loop SHALL be anchored to the shared beat clock at the beat nearest the first press, so a slightly early press becomes a pickup. Its length SHALL be rounded to a whole number of 4-beat bars (at least one), matching the sequencer's cycle. Presses that fall before the anchor or after the end SHALL wrap around inside the loop, and the person's timing relative to the beat SHALL be preserved rather than quantized.

#### Scenario: Rounding to bars
- **WHEN** a loop is closed after about 3 beats, and another after about 6.4 beats
- **THEN** the first lasts one bar (4 beats) and the second two bars (8 beats)

#### Scenario: Feel is preserved
- **WHEN** a press is recorded 0.3 beat after a beat
- **THEN** every repetition plays it 0.3 beat after the corresponding beat

### Requirement: Ghost fingers
Replayed gestures SHALL drive objects exactly like real fingers (press, move, release in local coordinates), SHALL be drawn as ghost finger marks, and SHALL NOT be recorded again. A finger still down when the loop closes SHALL receive a release at the end of the loop.

#### Scenario: Held note across the loop end
- **WHEN** a note is still held when the loop is closed
- **THEN** the ghost releases it at the end of each cycle

### Requirement: Loop status
The loop button SHALL show its state: a prompt to play something while armed, a sweep on each beat while recording, and while playing the length in bars plus a fill that sweeps across the button once per cycle.

#### Scenario: Playing loop
- **WHEN** a two bar loop is playing
- **THEN** the button reads that it is a 2 bar loop and its fill sweeps once every two bars
