# Proposal

> **Status: exploring.** This change is open on purpose: the decisions listed below are still being explored, so it has no specs or tasks yet and `openspec validate --all` reports it as invalid. Specs will be written as each decision is made.

## Why

Tocada's objects are organic controllers: a spring that keeps vibrating, a wheel that spins down, a belt you can scratch, triangles bouncing in honey. Today their gestures only reach Tocada's own sound engine. Sending them out as MIDI turns the workbench into a playable controller for any synthesizer or DAW on the computer, and receiving MIDI lets external keyboards, knobs and clocks play into the workbench. This widens the musical reach of the instrument without changing its character.

## What Changes

- **MIDI out**: sources send note on and note off with the touch velocity, each source on its own MIDI channel so per source pitch bends do not affect the others.
- The four link parameters go out as standard messages on the source's channel: volume as CC 7, space as CC 91, brightness as CC 74, pitch as pitch bend (with the bend range announced so receivers match Tocada's range).
- The shared beat clock goes out as MIDI clock (24 pulses per beat) with start and stop, so a DAW follows the workbench's tempo, sequencers and loop.
- **MIDI in**: external MIDI can drive the workbench (exact mapping to be decided, see below).
- A MIDI panel to pick input and output ports, and a sound switch: Tocada sound, MIDI only, or both.
- A source's MIDI channel is an option in its popover.
- Works where the browser supports Web MIDI (Chrome, Edge, Firefox, Opera). Safari has no Web MIDI: the MIDI controls stay hidden there. To reach apps on the same computer, people use a virtual port (IAC Driver on macOS, loopMIDI on Windows); the interface explains this.

How it affects playing: on screen nothing changes unless MIDI is enabled. With MIDI out, every gesture becomes expressive control data for other instruments; timing of outgoing notes is scheduled ahead with timestamps so sequencer notes stay tight.

Decisions to make before specs are written:

- MIDI in, notes: should incoming notes press the note objects that match their pitch (lighting them like ghost fingers), play whichever source is selected, or both?
- MIDI in, controllers: should knobs move modulators through a "MIDI learn" gesture (touch a modulator, turn a knob)?
- MIDI in, clock: should Tocada be able to follow an external clock, making the DAW the tempo leader?
- Channel assignment: automatic (next free channel when a source is placed) with manual override, or always manual?
- Should the MIDI settings travel with share links, or stay on the device like the language?

Out of scope: MIDI 2.0 and MPE zones, SysEx, recording MIDI files, and audio routing to other apps.

## Capabilities

### New Capabilities

- `midi`: MIDI output of notes, link parameters and clock; MIDI input mapping; port selection and the sound switch.

### Modified Capabilities

- `sound-sources`: each source gains a MIDI channel option.
- `musical-context`: the shared beat clock can be sent out, and possibly follow an external clock.

## Impact

- New module for Web MIDI access and message scheduling; hooks in the audio engine's note path and in link parameter updates.
- Top bar or a panel for MIDI settings; popover option for the channel.
- Requires a secure context (localhost or https, already the case on GitHub Pages) and a one time browser permission prompt.
- Builds on the archived changes `translate-codebase-to-english` and `add-interface-i18n`: English code and localized text (the `localization` spec).
