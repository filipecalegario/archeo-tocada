// Gesture loop. From Objetos.pdf: "the difference is that you can make loops with them!"
// Records every touch made on the objects (down, move, up) and replays it in a loop with ghost fingers.
// The loop is anchored to the beat nearest the first touch and lasts a whole number of bars,
// so it stays aligned with the sequencer and the workbench clock.

import { music, beatAt, timeOfBeat, BEATS_PER_BAR } from './music.js';

export class GestureLoop {
  constructor() {
    this.state = 'empty'; // empty | armed | recording | playing
    this.events = [];
    this.dur = 0;
    this.start = 0;
    this.prevT = 0;
    this.open = new Map(); // pid -> {id, lx, ly}
    this.ghosts = new Map(); // ghost pid -> {id, lx, ly, alive}
    this.beats = 0;
    this.bars = 0;
  }

  arm() {
    this.events = [];
    this.open.clear();
    this.state = 'armed';
  }

  record(type, obj, lx, ly, pid, now) {
    if (typeof pid === 'string') return; // ghosts are not recorded
    if (this.state === 'armed' && type === 'down') {
      this.state = 'recording';
      // the nearest beat becomes the start of the loop (a slightly early touch becomes a pickup)
      this.start = timeOfBeat(Math.round(beatAt(now)));
    }
    if (this.state !== 'recording') return;
    this.events.push({ t: now - this.start, type, id: obj.id, lx, ly, pid });
    if (type === 'up') this.open.delete(pid);
    else this.open.set(pid, { id: obj.id, lx, ly });
  }

  close(now) {
    if (this.state === 'armed') { this.state = 'empty'; return; }
    if (this.state !== 'recording') return;
    const raw = now - this.start;
    const beat = 60 / music.bpm;
    this.bars = Math.max(1, Math.round(raw / (beat * BEATS_PER_BAR)));
    this.beats = this.bars * BEATS_PER_BAR;
    this.dur = this.beats * beat;
    // fingers still down get an "up" at the end of the loop
    for (const [pid, a] of this.open) {
      this.events.push({ t: Math.min(raw, this.dur) - 0.002, type: 'up', id: a.id, lx: a.lx, ly: a.ly, pid });
    }
    this.open.clear();
    // whatever fell before the downbeat or after the end wraps around inside the loop
    for (const e of this.events) e.t = ((e.t % this.dur) + this.dur) % this.dur;
    this.events.sort((a, b) => a.t - b.t);
    if (!this.events.length) { this.state = 'empty'; return; }
    this.state = 'playing';
    // keep going on the same grid it was recorded on, without repeating what was just played
    this.prevT = this.phaseAt(now);
  }

  clear(dispatch) {
    for (const [pid, f] of this.ghosts) {
      if (f.alive) dispatch({ type: 'up', id: f.id, lx: f.lx, ly: f.ly, pid: pid.slice(1) });
    }
    this.ghosts.clear();
    this.events = [];
    this.state = 'empty';
  }

  update(now, dispatch) {
    if (this.state !== 'playing' || this.dur <= 0) return;
    const t = this.phaseAt(now);
    const fire = (a, b) => {
      for (const e of this.events) if (e.t > a && e.t <= b) dispatch(e);
    };
    if (t < this.prevT) { fire(this.prevT, this.dur); fire(-1, t); }
    else fire(this.prevT, t);
    this.prevT = t;
  }

  // seconds into the current cycle (the start may lie half a beat in the future, hence the double modulo)
  phaseAt(now) { return (((now - this.start) % this.dur) + this.dur) % this.dur; }

  // progress 0..1 of the current cycle, for drawing
  phase(now) {
    if (this.state !== 'playing') return 0;
    return this.phaseAt(now) / this.dur;
  }
}
