// Scales, scale degrees to MIDI, and the shared beat clock.
// The original had only major and minor (Project.swift, enum Mode) and a base at C3 (MIDI 48).

export const NOTE_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

export const SCALES = {
  'major': [0, 2, 4, 5, 7, 9, 11],
  'minor': [0, 2, 3, 5, 7, 8, 10],
  'dorian': [0, 2, 3, 5, 7, 9, 10],
  'mixolydian': [0, 2, 4, 5, 7, 9, 10],
  'major pentatonic': [0, 2, 4, 7, 9],
  'minor pentatonic': [0, 3, 5, 7, 10],
  'whole tone': [0, 2, 4, 6, 8, 10],
};

export const BASE_MIDI = 48;

export const music = {
  tonic: 0,
  mode: 'major',
  bpm: 96,
};

// Degree 0 is the tonic; degrees past the scale's length continue into the next octave.
export function midiFromDegree(degree, octave = 0) {
  const scale = SCALES[music.mode] || SCALES.major;
  const n = scale.length;
  const o = Math.floor(degree / n);
  const d = ((degree % n) + n) % n;
  return BASE_MIDI + music.tonic + (o + octave) * 12 + scale[d];
}

export function noteName(midi) {
  return NOTE_NAMES[((midi % 12) + 12) % 12];
}

export function hz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Semitones above the tonic of each scale degree within one octave, including the octave itself.
export function frets() {
  const scale = SCALES[music.mode] || SCALES.major;
  return [...scale, 12];
}

// Beat clock shared by the whole workbench: the sequencer and the loop enter on the beat through it.
// Time comes from performance.now() in seconds. Changing the tempo never makes the clock jump.
const clock = { anchor: 0, anchorBeat: 0 };

export function beatAt(t) {
  return clock.anchorBeat + (t - clock.anchor) * music.bpm / 60;
}

export function timeOfBeat(beat) {
  return clock.anchor + (beat - clock.anchorBeat) * 60 / music.bpm;
}

export function setTempo(bpm, t = performance.now() / 1000) {
  clock.anchorBeat = beatAt(t);
  clock.anchor = t;
  music.bpm = bpm;
}

export const BEATS_PER_BAR = 4;
