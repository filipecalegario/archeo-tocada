// Sources: objects that make notes.
// Visible text (labels, hints, option names) is still Portuguese until the interface is translated.

import { WorkbenchObject } from './base.js';
import { COLOR, CUBES, roundRect, text, mix, clamp, TITLE_FONT, block } from '../draw.js';
import { midiFromDegree, noteName, frets, music, beatAt, BEATS_PER_BAR } from '../music.js';
import { TIMBRES, TIMBRE_LABEL, TIMBRE_DESCRIPTION } from '../audio.js';

function timbreOption(obj, list = TIMBRES) {
  return {
    label: 'timbre',
    chips: list.map((t) => ({ label: TIMBRE_LABEL[t], value: t, title: TIMBRE_DESCRIPTION[t] })),
    current: () => obj.timbre,
    set: (v) => { obj.timbre = v; },
  };
}

const sustains = (timbre) => timbre === 'wind';

const OCTAVE_CHIPS = [{ label: 'grave', value: -1 }, { label: 'média', value: 0 }, { label: 'aguda', value: 1 }];

// ------------------------------------------------------------------
// Note: the original button (ButtonSoundObject.swift). One scale degree.
// New: velocity depends on where you hit it (the center is loudest),
// and a finger can slide from one note to its neighbor, as in the original touchesMoved.

export class Note extends WorkbenchObject {
  static type = 'note';
  static role = 'source';
  static label = 'nota';
  static hint = 'segure para soar, deslize para as vizinhas';

  constructor(d = {}) {
    super(d);
    this.degree = d.degree ?? 0;
    this.octave = d.octave ?? 0;
    this.timbre = d.timbre ?? 'tocada';
    this.fingers = new Map();
    this.glow = 0;
  }

  midi() { return midiFromDegree(this.degree, this.octave); }

  down(p, lx, ly, env) {
    const cx = this.fx + this.fw / 2, cy = this.fy + this.fh / 2;
    const dist = Math.hypot(lx - cx, ly - cy) / (this.fw / 2);
    const vel = p.pressure && p.pressure !== 0.5 ? p.pressure : clamp(1 - dist * 0.55, 0.3, 1);
    const voice = env.play(this, this.midi(), { vel });
    this.fingers.set(p.id, voice);
    this.glow = 1;
    env.ripple(this.x + cx, this.y + cy, vel);
  }

  up(p) {
    const voice = this.fingers.get(p.id);
    if (voice) voice.stop();
    this.fingers.delete(p.id);
  }

  update(dt) {
    const target = this.fingers.size ? 1 : 0;
    this.press += (target - this.press) * Math.min(1, dt * 30);
    if (!this.fingers.size) this.glow = Math.max(0, this.glow - dt * 2.2);
  }

  draw(g) {
    const face = mix(COLOR.amber, COLOR.amberLight, this.glow * 0.9);
    const o = this.drawBody(g, face, this.press * 0.85);
    const cx = this.fx + this.fw / 2 + o, cy = this.fy + this.fh / 2 + o;
    text(g, String(this.degree + 1), cx, cy - 3, { size: 40, weight: 900, font: TITLE_FONT, color: COLOR.graphite });
    text(g, noteName(this.midi()) + (this.octave > 0 ? '+' : this.octave < 0 ? '−' : ''), cx, cy + 22, { size: 12, weight: 600, color: COLOR.graphite });
    // timbre mark: small squares in the corner
    const ix = TIMBRES.indexOf(this.timbre);
    g.fillStyle = COLOR.graphite;
    for (let i = 0; i <= ix; i++) g.fillRect(this.fx + this.fw - 9 + o - i * 6, this.fy + this.fh - 9 + o, 3.5, 3.5);
  }

  data() { return { degree: this.degree, octave: this.octave, timbre: this.timbre }; }

  options() {
    return [
      {
        label: 'grau da escala',
        chips: Array.from({ length: 8 }, (_, i) => ({ label: String(i + 1), value: i, title: noteName(midiFromDegree(i)) })),
        current: () => this.degree,
        set: (v) => { this.degree = v; },
      },
      {
        label: 'oitava',
        chips: OCTAVE_CHIPS,
        current: () => this.octave,
        set: (v) => { this.octave = v; },
      },
      timbreOption(this),
    ];
  }

  dispose() {
    for (const v of this.fingers.values()) v?.stop(0.05);
    this.fingers.clear();
    super.dispose();
  }
}

// ------------------------------------------------------------------
// Sequencer: the belt from the sketches (ideias_v1.pdf, pages 2 to 4).
// Triangular pieces pass under the trigger and play. The belt has mass:
// drag it with a finger to scratch time and release it to fling it.

const STEPS = 16;
const ROWS = 8;

export class Sequencer extends WorkbenchObject {
  static type = 'sequencer';
  static w = 4;
  static h = 2;
  static role = 'source';
  static label = 'esteira';
  static hint = 'o botão liga no próximo tempo; toque na fita para pôr ou tirar peças, arraste para arranhar';

  constructor(d = {}) {
    super(d);
    this.pieces = (d.pieces || []).map((p) => ({ s: p.s, r: p.r, flash: 0 }));
    this.playing = d.playing ?? false;
    this.waiting = false; // asked to play, waiting for the next beat
    this.prevBeat = null;
    this.pulse = 0;
    this.buttonPress = 0;
    this.dir = d.dir ?? 1;
    this.speed = d.speed ?? 1;
    this.timbre = d.timbre ?? 'drum';
    this.pos = -0.02;
    this.prevPos = this.pos;
    this.push = 0;
    this.drag = null;
    this.triggerFlash = 0;
  }

  get bx() { return this.fx + 12; }
  get by() { return this.fy + 12; }
  get bw() { return this.fw - 48; }
  get bh() { return this.fh - 24; }
  get stepW() { return this.bw / STEPS; }
  get rowH() { return this.bh / ROWS; }
  get tx() { return this.bx + this.bw / 2; }
  // play button, in the strip to the right of the belt
  get buttonX() { return this.fx + this.fw - 18; }
  get buttonY() { return this.by + this.bh - 11; }
  onButton(lx, ly) { return Math.hypot(lx - this.buttonX, ly - this.buttonY) < 16; }

  toggle(on = !(this.playing || this.waiting)) {
    if (on) { if (!this.playing) this.waiting = true; }
    else { this.playing = false; this.waiting = false; }
  }

  // where the belt should be on the workbench clock: step 0 always falls on the downbeat of the bar
  posOnClock(beat) {
    const turn = (beat * (STEPS / BEATS_PER_BAR) * this.speed) % STEPS;
    return this.dir > 0 ? turn : -turn;
  }

  pieceX(s) {
    let d = this.pos - s;
    d = ((d % STEPS) + STEPS + STEPS / 2) % STEPS - STEPS / 2;
    return this.tx + d * this.stepW;
  }

  onBelt(lx, ly) {
    return lx >= this.bx && lx <= this.bx + this.bw && ly >= this.by - 4 && ly <= this.by + this.bh + 4;
  }

  rowAt(ly) { return clamp(Math.floor((ly - this.by) / this.rowH), 0, ROWS - 1); }

  down(p, lx, ly) {
    if (this.onButton(lx, ly)) {
      if (!p.ghost) { this.toggle(); this.buttonPress = 1; }
      return;
    }
    if (!this.onBelt(lx, ly)) return;
    const r = this.rowAt(ly);
    const target = this.pieces.find((pc) => pc.r === r && Math.abs(this.pieceX(pc.s) - lx) < this.stepW * 0.7);
    if (target) {
      this.drag = { id: p.id, mode: 'piece', piece: target, moved: false };
    } else {
      this.drag = { id: p.id, mode: 'belt', x0: lx, pos0: this.pos, lastX: lx, lastT: performance.now(), v: 0, moved: false, r };
    }
  }

  move(p, lx, ly, env) {
    const a = this.drag;
    if (!a || a.id !== p.id) return;
    if (a.mode === 'piece') {
      const r = this.rowAt(ly);
      if (r !== a.piece.r) {
        a.piece.r = r;
        a.moved = true;
        a.piece.flash = 1;
        env.play(this, midiFromDegree(ROWS - 1 - r), { vel: 0.5, dur: 0.15 });
      }
    } else {
      const dx = lx - a.x0;
      if (Math.abs(dx) > 6) a.moved = true;
      if (a.moved) {
        const now = performance.now();
        const dt = Math.max(1, now - a.lastT) / 1000;
        const vInst = (lx - a.lastX) / this.stepW / dt;
        a.v = a.v * 0.6 + vInst * 0.4;
        a.lastX = lx; a.lastT = now;
        this.pos = a.pos0 + dx / this.stepW;
      }
    }
  }

  up(p, lx, ly, env) {
    const a = this.drag;
    if (!a || a.id !== p.id) return;
    this.drag = null;
    if (a.mode === 'piece') {
      if (!a.moved) this.pieces.splice(this.pieces.indexOf(a.piece), 1);
    } else if (!a.moved) {
      const s = ((Math.round(this.pos - (lx - this.tx) / this.stepW) % STEPS) + STEPS) % STEPS;
      const r = a.r;
      const existing = this.pieces.find((pc) => pc.s === s && pc.r === r);
      if (!existing) {
        this.pieces.push({ s, r, flash: 1 });
        env.play(this, midiFromDegree(ROWS - 1 - r), { vel: 0.45, dur: 0.15 });
      }
    } else {
      this.push = clamp(a.v, -80, 80) - this.baseSpeed();
    }
  }

  baseSpeed() {
    return this.playing ? (music.bpm / 60) * 4 * this.speed * this.dir : 0;
  }

  update(dt, env) {
    this.prevPos = this.pos;
    const beat = beatAt(env.now);
    const free = !this.drag || this.drag.mode !== 'belt' || !this.drag.moved;
    if (this.waiting && env.on && this.prevBeat !== null && Math.floor(beat) > Math.floor(this.prevBeat)) {
      // enter on the beat, already at the bar position
      this.waiting = false;
      this.playing = true;
      this.push = 0;
      this.prevPos = this.posOnClock(Math.floor(beat)) - this.dir * 1e-4;
      this.pos = this.posOnClock(beat);
      this.pulse = 1;
    } else if (free && env.on) {
      const base = this.baseSpeed();
      let corr = 0;
      if (this.playing && Math.abs(this.push) < 0.5) {
        // after being scratched or flung, the belt eases back into time
        let err = (this.posOnClock(beat) - this.pos) % STEPS;
        if (err > STEPS / 2) err -= STEPS;
        if (err < -STEPS / 2) err += STEPS;
        const lim = Math.abs(base) * 0.5;
        corr = clamp(err * 3, -lim, lim);
      }
      this.pos += (base + this.push + corr) * dt;
      this.push *= Math.exp(-dt / 0.55);
      if (Math.abs(this.push) < 0.01) this.push = 0;
    }
    if (this.prevBeat !== null && Math.floor(beat) > Math.floor(this.prevBeat)) this.pulse = 1;
    this.prevBeat = beat;
    this.pulse = Math.max(0, this.pulse - dt * 5);
    this.buttonPress = Math.max(0, this.buttonPress - dt * 6);
    // keep the position in a bounded range so it does not lose precision
    if (Math.abs(this.pos) > STEPS * 1000) { this.pos %= STEPS; this.prevPos = this.pos; }
    const a = this.prevPos, b = this.pos;
    if (a !== b && env.on) {
      const lo = Math.min(a, b), hi = Math.max(a, b);
      for (const pc of this.pieces) {
        const k = Math.ceil((lo - pc.s) / STEPS - 1e-9);
        const xk = pc.s + STEPS * k;
        if (xk > lo && xk <= hi && hi - lo < STEPS) {
          const midi = midiFromDegree(ROWS - 1 - pc.r);
          const vel = 0.55 + 0.4 * (1 - pc.r / ROWS) * 0.5 + Math.random() * 0.1;
          env.play(this, midi, { vel, dur: sustains(this.timbre) ? 0.28 : undefined });
          pc.flash = 1;
          this.triggerFlash = 1;
          env.ripple(this.x + this.tx, this.y + this.by + (pc.r + 0.5) * this.rowH, 0.5);
        }
      }
    }
    for (const pc of this.pieces) pc.flash = Math.max(0, pc.flash - dt * 3);
    this.triggerFlash = Math.max(0, this.triggerFlash - dt * 4);
  }

  draw(g) {
    this.drawBody(g, COLOR.amber);
    const { bx, by, bw, bh } = this;
    // the belt
    roundRect(g, bx, by, bw, bh, 4);
    g.fillStyle = COLOR.graphiteDeep;
    g.fill();
    g.save();
    roundRect(g, bx, by, bw, bh, 4);
    g.clip();
    // slats that run with the belt
    g.strokeStyle = 'rgba(228,230,231,0.09)';
    g.lineWidth = 1;
    for (let i = 0; i < STEPS; i++) {
      const x = this.pieceX(i);
      g.beginPath();
      g.moveTo(x, by);
      g.lineTo(x, by + bh);
      g.stroke();
      if (i % 4 === 0) {
        g.fillStyle = 'rgba(228,230,231,0.22)';
        g.fillRect(x - 1, by + 1, 2, 4);
        g.fillRect(x - 1, by + bh - 5, 2, 4);
      }
    }
    // pieces
    const rh = this.rowH;
    for (const pc of this.pieces) {
      const x = this.pieceX(pc.s);
      const y = by + (pc.r + 0.5) * rh;
      const t = rh * 0.42 * (1 + pc.flash * 0.5);
      g.fillStyle = mix(COLOR.amber, '#FFFFFF', pc.flash * 0.7);
      g.beginPath();
      g.moveTo(x, y - t);
      g.lineTo(x + t * 0.95, y + t * 0.7);
      g.lineTo(x - t * 0.95, y + t * 0.7);
      g.closePath();
      g.fill();
    }
    g.restore();
    // trigger (the vertical wire with small balls at its ends, as in the sketch)
    const tx = this.tx;
    g.strokeStyle = mix(COLOR.graphite, COLOR.amberLight, this.triggerFlash);
    g.lineWidth = 2.5 + this.triggerFlash * 1.5;
    g.beginPath();
    g.moveTo(tx, by - 8);
    g.lineTo(tx, by + bh + 8);
    g.stroke();
    g.fillStyle = COLOR.graphite;
    g.beginPath(); g.arc(tx, by - 8, 4, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(tx, by + bh + 8, 4, 0, Math.PI * 2); g.fill();
    // play button: triangle when stopped, square when playing, blinking triangle while waiting for the beat
    const px = this.buttonX, py = this.buttonY + this.buttonPress * 1.5;
    g.fillStyle = COLOR.graphite;
    g.beginPath(); g.arc(px, py, 11, 0, Math.PI * 2); g.fill();
    if (this.playing) {
      g.strokeStyle = `rgba(251,176,64,${0.25 + this.pulse * 0.75})`;
      g.lineWidth = 2;
      g.beginPath(); g.arc(px, py, 11 + this.pulse * 3, 0, Math.PI * 2); g.stroke();
      g.fillStyle = COLOR.amber;
      g.fillRect(px - 4, py - 4, 8, 8);
    } else {
      const blink = this.waiting ? 0.35 + 0.65 * (Math.sin(performance.now() / 70) * 0.5 + 0.5) : 1;
      g.fillStyle = `rgba(251,176,64,${blink})`;
      g.beginPath();
      g.moveTo(px - 3.5, py - 5.5);
      g.lineTo(px + 5.5, py);
      g.lineTo(px - 3.5, py + 5.5);
      g.closePath();
      g.fill();
    }
    const tag = (this.dir < 0 ? '◀' : '') + (this.speed === 1 ? '' : this.speed > 1 ? '×' + this.speed : '÷' + (1 / this.speed));
    if (tag) text(g, tag, px, this.by + 6, { size: 11, weight: 700, align: 'center', baseline: 'top' });
  }

  data() {
    return { pieces: this.pieces.map(({ s, r }) => ({ s, r })), playing: this.playing, dir: this.dir, speed: this.speed, timbre: this.timbre };
  }

  state() { return { pieces: this.pieces.map(({ s, r }) => ({ s, r })), playing: this.playing, dir: this.dir, speed: this.speed }; }
  restore(e) {
    this.pieces = e.pieces.map((p) => ({ ...p, flash: 0.6 }));
    this.toggle(!!e.playing);
    this.dir = e.dir; this.speed = e.speed;
  }

  options() {
    return [
      {
        label: 'movimento',
        actions: [
          { label: this.playing || this.waiting ? 'parar' : 'tocar', run: () => this.toggle() },
          { label: 'inverter', run: () => { this.dir *= -1; } },
          { label: '×2', run: () => { this.speed = Math.min(4, this.speed * 2); } },
          { label: '÷2', run: () => { this.speed = Math.max(0.25, this.speed / 2); } },
        ],
      },
      {
        label: 'peças',
        actions: [
          { label: 'sortear', run: () => this.randomize() },
          { label: 'limpar', run: () => { this.pieces = []; } },
        ],
      },
      timbreOption(this),
    ];
  }

  randomize() {
    this.pieces = [];
    const n = 5 + Math.floor(Math.random() * 6);
    for (let i = 0; i < n; i++) {
      const s = Math.floor(Math.random() * STEPS);
      const r = Math.floor(Math.random() * ROWS);
      if (!this.pieces.find((p) => p.s === s)) this.pieces.push({ s, r, flash: 1 });
    }
  }
}

// ------------------------------------------------------------------
// String: sketch 4 of ideias_v1.pdf. Pull the string and release it to pluck.
// The bridge slides and bends the pitch of the ringing string; on release it glides to the nearest scale fret.

export class PluckedString extends WorkbenchObject {
  static type = 'string';
  static w = 3;
  static h = 1;
  static role = 'source';
  static label = 'corda';
  static hint = 'puxe a corda e solte; deslize a ponte para dobrar a nota';

  constructor(d = {}) {
    super(d);
    this.timbre = 'pluck';
    this.material = d.material ?? 'nylon';
    this.octave = d.octave ?? 0;
    this.bridge = d.bridge ?? 0; // semitones above the open string (0..12)
    this.bridgeTarget = null;
    this.voice = null;
    this.amp = 0;
    this.phase = 0;
    this.pull = null; // {id, def, x, slipped, side}
    this.bridgeDrag = null;
  }

  get sy() { return this.fy + this.fh / 2; }
  get pegX() { return this.fx + 16; }
  get xMax() { return this.fx + this.fw - 12; }
  get Lmax() { return this.xMax - this.pegX; }
  bridgeX(semi = this.bridge) { return this.pegX + this.Lmax / Math.pow(2, semi / 12); }
  semiAtX(x) { return clamp(12 * Math.log2(this.Lmax / Math.max(1, x - this.pegX)), 0, 12); }

  baseMidi() { return midiFromDegree(0, this.octave); }

  down(p, lx, ly) {
    const px = this.bridgeX();
    if (Math.abs(lx - px) < 16) {
      this.bridgeDrag = { id: p.id };
      this.bridgeTarget = null;
      return;
    }
    if (lx > this.pegX && lx < px) {
      this.pull = { id: p.id, def: clamp(ly - this.sy, -26, 26), x: lx };
      if (Math.abs(ly - this.sy) > 20) this.pull.def = 0;
    }
  }

  move(p, lx, ly, env) {
    if (this.bridgeDrag?.id === p.id) {
      this.bridge = this.semiAtX(clamp(lx, this.bridgeX(12), this.xMax));
      this.applyBridge();
      return;
    }
    const pu = this.pull;
    if (pu?.id === p.id) {
      pu.x = clamp(lx, this.pegX + 4, this.bridgeX() - 4);
      const finger = clamp(ly - this.sy, -30, 30);
      if (pu.slipped) {
        // the string slipped from the finger and rings freely; crossing it again plucks it again
        if (Math.sign(finger) !== pu.side && Math.abs(finger) > 6) {
          this.pluck(env, 0.5);
          pu.side = Math.sign(finger);
        }
      } else if (Math.abs(finger) >= 26) {
        this.pluck(env, Math.abs(finger) / 26);
        this.pull = { id: p.id, def: 0, x: pu.x, slipped: true, side: Math.sign(finger) };
      } else {
        pu.def = finger;
      }
    }
  }

  up(p, lx, ly, env) {
    if (this.bridgeDrag?.id === p.id) {
      this.bridgeDrag = null;
      // glide to the nearest fret
      const fr = frets();
      let best = fr[0];
      for (const t of fr) if (Math.abs(t - this.bridge) < Math.abs(best - this.bridge)) best = t;
      this.bridgeTarget = best;
      return;
    }
    const pu = this.pull;
    if (pu?.id === p.id) {
      this.pull = null;
      if (pu.slipped) return;
      const force = Math.abs(pu.def) > 3 ? Math.abs(pu.def) / 26 : 0.45;
      this.pluck(env, force);
    }
  }

  pluck(env, force) {
    if (this.voice) this.voice.stop(0.03);
    this.voice = env.play(this, this.baseMidi(), { vel: clamp(force, 0.2, 1), steel: this.material === 'steel', rate: Math.pow(2, this.bridge / 12) });
    this.amp = 6 + force * 10;
    env.ripple(this.x + (this.pegX + this.bridgeX()) / 2, this.y + this.sy, force);
  }

  applyBridge() {
    if (this.voice) this.voice.rate(Math.pow(2, this.bridge / 12));
  }

  update(dt) {
    if (this.bridgeTarget !== null) {
      const d = this.bridgeTarget - this.bridge;
      this.bridge += d * Math.min(1, dt * 9);
      if (Math.abs(d) < 0.01) { this.bridge = this.bridgeTarget; this.bridgeTarget = null; }
      this.applyBridge();
    }
    this.amp *= Math.exp(-dt * (this.material === 'steel' ? 0.9 : 1.6));
    this.phase += dt * (26 + this.bridge * 2.5);
  }

  draw(g) {
    this.drawBody(g, COLOR.amber);
    const y = this.sy;
    // fingerboard
    roundRect(g, this.pegX - 6, y - 16, this.xMax - this.pegX + 14, 32, 4);
    g.fillStyle = COLOR.graphiteDeep;
    g.fill();
    // scale frets
    const fr = frets();
    for (const t of fr) {
      const x = this.bridgeX(t);
      g.fillStyle = t === 0 || t === 12 ? COLOR.amber : 'rgba(228,230,231,0.35)';
      g.fillRect(x - 1, y - 14, 2, t === 0 || t === 12 ? 28 : 6);
      g.fillRect(x - 1, y + 8, 2, t === 0 || t === 12 ? 0 : 6);
    }
    const px = this.bridgeX();
    // the string
    g.strokeStyle = this.material === 'steel' ? '#E8ECEE' : '#F3E6CF';
    g.lineWidth = this.material === 'steel' ? 1.6 : 2.4;
    g.beginPath();
    g.moveTo(this.pegX, y);
    if (this.pull && !this.pull.slipped) {
      g.lineTo(this.pull.x, y + this.pull.def);
    } else {
      const mid = (this.pegX + px) / 2;
      const offset = Math.sin(this.phase) * this.amp;
      g.quadraticCurveTo(mid, y + offset * 2, px, y);
    }
    g.lineTo(px, y);
    g.stroke();
    // the rest of the string past the bridge, muted
    g.strokeStyle = 'rgba(243,230,207,0.3)';
    g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(px, y); g.lineTo(this.xMax + 4, y); g.stroke();
    // fixed peg
    g.fillStyle = COLOR.mist;
    g.beginPath(); g.arc(this.pegX, y, 5, 0, Math.PI * 2); g.fill();
    g.fillStyle = COLOR.graphite;
    g.beginPath(); g.arc(this.pegX, y, 2, 0, Math.PI * 2); g.fill();
    // movable bridge
    block(g, px - 7, y - 20, 14, 36, { face: this.bridgeDrag ? COLOR.amberLight : COLOR.mistLight, depth: 3, radius: 3, press: this.bridgeDrag ? 0.6 : 0 });
    g.fillStyle = COLOR.graphite;
    g.fillRect(px - 1 + (this.bridgeDrag ? 2 : 0), y - 14 + (this.bridgeDrag ? 2 : 0), 2, 24);
    text(g, noteName(this.baseMidi() + Math.round(this.bridge)), this.fx + this.fw - 6, this.fy + 9, { size: 11, weight: 700, align: 'right' });
  }

  data() { return { material: this.material, octave: this.octave, bridge: this.bridge }; }
  state() { return { bridge: this.bridge }; }
  restore(e) { this.bridgeTarget = e.bridge; }

  options() {
    return [
      {
        label: 'material',
        chips: [{ label: 'nylon', value: 'nylon' }, { label: 'aço', value: 'steel' }],
        current: () => this.material,
        set: (v) => { this.material = v; },
      },
      {
        label: 'oitava',
        chips: OCTAVE_CHIPS,
        current: () => this.octave,
        set: (v) => { this.octave = v; },
      },
    ];
  }
}

// ------------------------------------------------------------------
// Collision: sketch 6 of ideias_v1.pdf and "collision triangles" in Objetos.pdf.
// Each triangle carries a chord (one degree per vertex). When it hits a wall or another triangle,
// it plays the vertex that hit. Rubbing a finger across the field stirs everything.

const VISCOSITY = { vacuum: 0, water: 0.35, honey: 1.8 };
const MEDIUM_LABEL = { vacuum: 'vácuo', water: 'água', honey: 'mel' };

export class Collision extends WorkbenchObject {
  static type = 'collision';
  static w = 3;
  static h = 2;
  static role = 'source';
  static label = 'colisão';
  static hint = 'toque o vazio para criar triângulos, esfregue para agitar';

  constructor(d = {}) {
    super(d);
    this.timbre = d.timbre ?? 'bell';
    this.medium = d.medium ?? 'water';
    this.R = 13;
    this.tris = (d.tris || []).map((t) => this.newTri(t.x, t.y, t.base));
    if (!d.tris) {
      this.tris.push(this.newTri(60, 50, 0), this.newTri(150, 90, 2), this.newTri(110, 40, 4));
    }
    this.touches = new Map();
    this.sparks = [];
  }

  get cx0() { return this.fx + 10; }
  get cy0() { return this.fy + 10; }
  get cw() { return this.fw - 20; }
  get ch() { return this.fh - 20; }

  newTri(x, y, base = Math.floor(Math.random() * 5)) {
    const ang = Math.random() * Math.PI * 2;
    const v = 40 + Math.random() * 50;
    return { x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, a: Math.random() * 6, va: (Math.random() - 0.5) * 2, base, flash: [0, 0, 0], cooldown: 0 };
  }

  vertices(t) {
    const out = [];
    for (let k = 0; k < 3; k++) {
      const a = t.a + (k * Math.PI * 2) / 3 - Math.PI / 2;
      out.push([t.x + Math.cos(a) * this.R * 1.25, t.y + Math.sin(a) * this.R * 1.25]);
    }
    return out;
  }

  sound(env, t, k, force) {
    if (t.cooldown > 0) return;
    const degree = t.base + k * 2; // triad: 1, 3, 5
    env.play(this, midiFromDegree(degree), { vel: clamp(force, 0.12, 1), dur: sustains(this.timbre) ? 0.35 : undefined });
    t.flash[k] = 1;
    t.cooldown = 0.07;
  }

  down(p, lx, ly) {
    const t = this.tris.find((t) => Math.hypot(t.x - lx, t.y - ly) < this.R + 10);
    if (t) this.touches.set(p.id, { mode: 'grab', t, lx, ly, vx: 0, vy: 0, time: performance.now(), moved: false });
    else this.touches.set(p.id, { mode: 'rub', lx, ly, x0: lx, y0: ly, time: performance.now(), moved: false });
  }

  move(p, lx, ly) {
    const to = this.touches.get(p.id);
    if (!to) return;
    const now = performance.now();
    const dt = Math.max(1, now - to.time) / 1000;
    const vx = (lx - to.lx) / dt, vy = (ly - to.ly) / dt;
    if (to.mode === 'grab') {
      to.t.x = clamp(lx, this.cx0 + this.R, this.cx0 + this.cw - this.R);
      to.t.y = clamp(ly, this.cy0 + this.R, this.cy0 + this.ch - this.R);
      to.vx = to.vx * 0.5 + vx * 0.5;
      to.vy = to.vy * 0.5 + vy * 0.5;
      to.t.vx = 0; to.t.vy = 0;
    } else {
      if (Math.hypot(lx - to.x0, ly - to.y0) > 6) to.moved = true;
      for (const t of this.tris) {
        const d = Math.hypot(t.x - lx, t.y - ly);
        if (d < 70) {
          const f = (1 - d / 70) * 0.5;
          t.vx += vx * f * dt * 6 + (Math.random() - 0.5) * 30;
          t.vy += vy * f * dt * 6 + (Math.random() - 0.5) * 30;
          t.va += (Math.random() - 0.5) * 2;
        }
      }
    }
    to.lx = lx; to.ly = ly; to.time = now;
  }

  up(p, lx, ly, env) {
    const to = this.touches.get(p.id);
    this.touches.delete(p.id);
    if (!to) return;
    if (to.mode === 'grab') {
      to.t.vx = clamp(to.vx, -600, 600);
      to.t.vy = clamp(to.vy, -600, 600);
    } else if (!to.moved && this.tris.length < 8) {
      const t = this.newTri(clamp(lx, this.cx0 + this.R, this.cx0 + this.cw - this.R), clamp(ly, this.cy0 + this.R, this.cy0 + this.ch - this.R));
      this.tris.push(t);
      this.sound(env, t, 0, 0.5);
    }
  }

  update(dt, env) {
    const visc = VISCOSITY[this.medium] ?? 0.35;
    const R = this.R;
    const x0 = this.cx0 + R, x1 = this.cx0 + this.cw - R, y0 = this.cy0 + R, y1 = this.cy0 + this.ch - R;
    const grabbed = new Set([...this.touches.values()].filter((t) => t.mode === 'grab').map((t) => t.t));
    for (const t of this.tris) {
      t.cooldown = Math.max(0, t.cooldown - dt);
      for (let k = 0; k < 3; k++) t.flash[k] = Math.max(0, t.flash[k] - dt * 3);
      if (grabbed.has(t)) continue;
      // wander: a gentle random walk
      t.vx += (Math.random() - 0.5) * 60 * dt * (visc > 1 ? 2 : 1);
      t.vy += (Math.random() - 0.5) * 60 * dt * (visc > 1 ? 2 : 1);
      const damping = Math.exp(-visc * dt);
      t.vx *= damping; t.vy *= damping;
      const vel = Math.hypot(t.vx, t.vy);
      if (vel > 700) { t.vx *= 700 / vel; t.vy *= 700 / vel; }
      if (vel < 14 && visc < 1) { t.vx *= 1.02; t.vy *= 1.02; }
      t.x += t.vx * dt; t.y += t.vy * dt;
      t.a += t.va * dt;
      t.va *= Math.exp(-0.6 * dt);
      // walls
      const hit = (axis, lim, sign) => {
        const vn = Math.abs(axis === 'x' ? t.vx : t.vy);
        if (axis === 'x') { t.x = lim; t.vx = sign * Math.abs(t.vx) * 0.93; }
        else { t.y = lim; t.vy = sign * Math.abs(t.vy) * 0.93; }
        t.va += (Math.random() - 0.5) * 3;
        if (vn > 16) {
          const vs = this.vertices(t);
          let k = 0, best = Infinity;
          vs.forEach(([vx, vy], i) => {
            const d = axis === 'x' ? Math.abs(vx - (sign > 0 ? x0 - R : x1 + R)) : Math.abs(vy - (sign > 0 ? y0 - R : y1 + R));
            if (d < best) { best = d; k = i; }
          });
          this.sound(env, t, k, vn / 320);
          this.sparks.push({ x: vs[k][0], y: vs[k][1], v: 1, axis });
        }
      };
      if (t.x < x0) hit('x', x0, 1);
      if (t.x > x1) hit('x', x1, -1);
      if (t.y < y0) hit('y', y0, 1);
      if (t.y > y1) hit('y', y1, -1);
    }
    // triangle against triangle
    for (let i = 0; i < this.tris.length; i++) {
      for (let j = i + 1; j < this.tris.length; j++) {
        const a = this.tris[i], b = this.tris[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > 0 && d < R * 2.1) {
          const nx = dx / d, ny = dy / d;
          const overlap = (R * 2.1 - d) / 2;
          a.x -= nx * overlap; a.y -= ny * overlap; b.x += nx * overlap; b.y += ny * overlap;
          const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
          if (rel > 0) {
            a.vx -= rel * nx; a.vy -= rel * ny;
            b.vx += rel * nx; b.vy += rel * ny;
            if (rel > 20) {
              this.sound(env, a, Math.floor(Math.random() * 3), rel / 360);
              this.sound(env, b, Math.floor(Math.random() * 3), rel / 360);
              this.sparks.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, v: 1, axis: 'c' });
            }
          }
        }
      }
    }
    for (const f of this.sparks) f.v -= dt * 4;
    this.sparks = this.sparks.filter((f) => f.v > 0);
  }

  draw(g) {
    this.drawBody(g, COLOR.amber);
    roundRect(g, this.cx0, this.cy0, this.cw, this.ch, 8);
    g.fillStyle = COLOR.graphiteDeep;
    g.fill();
    // texture of the medium: denser the more viscous it is
    const visc = VISCOSITY[this.medium] ?? 0.35;
    if (visc > 0) {
      g.fillStyle = `rgba(228,230,231,${0.05 + visc * 0.03})`;
      for (let i = 0; i < 26; i++) {
        const x = this.cx0 + ((i * 37) % this.cw);
        const y = this.cy0 + ((i * 53) % this.ch);
        g.fillRect(x, y, 1.5, 1.5);
      }
    }
    for (const f of this.sparks) {
      g.strokeStyle = `rgba(255,212,138,${f.v})`;
      g.lineWidth = 2;
      const r = 4 + (1 - f.v) * 12;
      g.beginPath();
      g.arc(f.x, f.y, r, 0, Math.PI * 2);
      g.stroke();
    }
    for (const t of this.tris) {
      const vs = this.vertices(t);
      g.fillStyle = COLOR.mist;
      g.beginPath();
      g.moveTo(vs[0][0], vs[0][1]); g.lineTo(vs[1][0], vs[1][1]); g.lineTo(vs[2][0], vs[2][1]);
      g.closePath();
      g.fill();
      // inner inverted triangle, as in the pen drawing
      g.fillStyle = COLOR.graphiteDeep;
      g.beginPath();
      const mids = [0, 1, 2].map((k) => [(vs[k][0] + vs[(k + 1) % 3][0]) / 2, (vs[k][1] + vs[(k + 1) % 3][1]) / 2]);
      g.moveTo(...mids[0]); g.lineTo(...mids[1]); g.lineTo(...mids[2]);
      g.closePath();
      g.fill();
      vs.forEach(([x, y], k) => {
        if (t.flash[k] > 0.02) {
          g.fillStyle = CUBES[(t.base + k) % 4];
          g.beginPath();
          g.arc(x, y, 3 + t.flash[k] * 5, 0, Math.PI * 2);
          g.fill();
        }
      });
    }
  }

  data() { return { timbre: this.timbre, medium: this.medium, tris: this.tris.map((t) => ({ x: Math.round(t.x), y: Math.round(t.y), base: t.base })) }; }
  state() { return { tris: this.tris.map((t) => ({ x: t.x, y: t.y, vx: t.vx, vy: t.vy, base: t.base })) }; }
  restore(e) {
    this.tris = e.tris.map((s) => ({ ...this.newTri(s.x, s.y, s.base), vx: s.vx, vy: s.vy }));
  }

  options() {
    return [
      {
        label: 'meio',
        chips: Object.keys(VISCOSITY).map((v) => ({ label: MEDIUM_LABEL[v], value: v })),
        current: () => this.medium,
        set: (v) => { this.medium = v; },
      },
      {
        label: 'triângulos',
        actions: [
          { label: 'sacudir', run: () => this.tris.forEach((t) => { t.vx += (Math.random() - 0.5) * 700; t.vy += (Math.random() - 0.5) * 700; }) },
          { label: 'mais um', run: () => { if (this.tris.length < 8) this.tris.push(this.newTri(this.cx0 + this.cw / 2, this.cy0 + this.ch / 2)); } },
          { label: 'menos um', run: () => { this.tris.pop(); } },
        ],
      },
      timbreOption(this),
    ];
  }
}
