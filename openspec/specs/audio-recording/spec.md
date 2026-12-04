# audio-recording Specification

## Purpose
People can take the sound of a session with them as an audio file, recorded from the master output in the browser.

## Requirements

### Requirement: Record and download
The record button SHALL start recording the master output and pressing it again SHALL stop and download the take as an audio file named with the date and time, in the best format the browser supports (WebM, MP4 or Ogg).

#### Scenario: Take a recording
- **WHEN** a person presses record, plays for a while and presses it again
- **THEN** an audio file of what was heard is downloaded

#### Scenario: Unsupported browser
- **WHEN** the browser cannot record audio
- **THEN** a message says so and nothing else changes

### Requirement: Recording status
While recording, the button SHALL show that it is recording.

#### Scenario: During a take
- **WHEN** a recording is in progress
- **THEN** the record button stays highlighted with a pulsing mark until stopped
