// Base of every object on the workbench.
// Role 'source': makes notes and owns an audio Channel.
// Role 'modulator': produces a 0..1 value that changes the sources it touches.
// As in the original PlayScene.swift, the side where the modulator touches the source decides the effect:
// top = volume, bottom = pitch, left = space, right = brightness.

import { block, COLOR } from '../draw.js';
import { t } from '../i18n/index.js';

export const CELL = 80; // cell size in logical pixels
export const COLS = 16;
export const ROWS = 9;
export const DEPTH = 7; // depth of the extrusion
export const INSET = 5;

let counter = 0;
export function newId() {
  counter++;
  return Date.now().toString(36).slice(-4) + counter.toString(36) + Math.random().toString(36).slice(2, 5);
}

export class WorkbenchObject {
  static type = 'object';
  static w = 1;
  static h = 1;
  static role = 'modulator';
  // visible name and hint, in the active language
  static get label() { return t(`object.${this.type}.name`); }
  static get hint() { return t(`object.${this.type}.hint`); }
  static bipolar = false;

  constructor(d = {}) {
    this.id = d.id || newId();
    this.gx = d.gx ?? 0;
    this.gy = d.gy ?? 0;
    this.press = 0;
    this.lift = 0;
    this.floating = null; // {x, y} in pixels while being carried
    this.sides = { top: [], bottom: [], left: [], right: [] };
    this.channel = null;
  }

  get w() { return this.constructor.w; }
  get h() { return this.constructor.h; }
  get W() { return this.constructor.w * CELL; }
  get H() { return this.constructor.h * CELL; }
  get role() { return this.constructor.role; }
  get x() { return this.floating ? this.floating.x : this.gx * CELL; }
  get y() { return this.floating ? this.floating.y : this.gy * CELL; }

  // face rectangle, in local coordinates
  get fx() { return INSET; }
  get fy() { return INSET; }
  get fw() { return this.W - INSET - DEPTH - 2; }
  get fh() { return this.H - INSET - DEPTH - 2; }

  value() { return 0; }

  contains(px, py) {
    return px >= this.x && py >= this.y && px < this.x + this.W && py < this.y + this.H;
  }

  // the grip: the small cube at the top left corner
  onGrip(px, py) {
    const dx = px - (this.x + 6), dy = py - (this.y + 6);
    return dx * dx + dy * dy < 17 * 17;
  }

  down() {}
  move() {}
  up() {}
  update() {}
  draw() {}

  drawBody(g, face, press = 0) {
    const depth = DEPTH + this.lift * 9;
    const rise = -this.lift * 4;
    return block(g, this.fx + rise, this.fy + rise, this.fw, this.fh, { face, depth, press, radius: 7 });
  }

  drawGrip(g) {
    const color = this.role === 'source' ? COLOR.rust : COLOR.salmon;
    const s = -this.lift * 4;
    block(g, -1 + s, -1 + s, 13, 13, { face: color, depth: 3, radius: 2.5 });
  }

  serialize() {
    return { type: this.constructor.type, id: this.id, gx: this.gx, gy: this.gy, ...this.data() };
  }
  data() { return {}; }

  // dynamic state for the scenes (the 4 slots of the original SavedStateManager)
  state() { return null; }
  restore() {}

  options() { return []; }

  dispose() {
    if (this.channel) { this.channel.disconnect(); this.channel = null; }
  }
}
