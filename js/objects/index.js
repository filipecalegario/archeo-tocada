import { Note, Sequencer, PluckedString, Collision } from './sources.js';
import { Slider, Spring, Wheel, Thermal, Goo } from './modulators.js';

export const TYPES = { note: Note, sequencer: Sequencer, string: PluckedString, collision: Collision, slider: Slider, spring: Spring, wheel: Wheel, thermal: Thermal, goo: Goo };

// Drawer families; labels are keys in js/i18n.
export const FAMILIES = [
  { label: 'family.sources', types: ['note', 'sequencer', 'string', 'collision'] },
  { label: 'family.modulators', types: ['slider', 'spring', 'wheel', 'thermal', 'goo'] },
];

export function create(data) {
  const T = TYPES[data.type];
  return T ? new T(data) : null;
}
