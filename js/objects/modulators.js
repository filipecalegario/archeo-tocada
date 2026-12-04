// Modulators: produce a 0..1 value that changes the sources they touch.
// "bipolar" means the rest position is the middle (0.5): used as pitch, it bends the note up and down.
// Visible text (labels, hints, option names) is still Portuguese until the interface is translated.

import { WorkbenchObject } from './base.js';
import { COLOR, CUBES, roundRect, text, mix, clamp, block } from '../draw.js';

function track(g, x, y, h) {
  roundRect(g, x - 4, y, 8, h, 4);
  g.fillStyle = COLOR.graphiteDeep;
  g.fill();
}

// ------------------------------------------------------------------
// Slider: SliderSoundObject.swift. Snaps to the middle, like the original (distanceToSnap).

export class Slider extends WorkbenchObject {
  static type = 'slider';
  static w = 1;
  static h = 3;
  static label = 'slider';
  static hint = 'arraste; o meio tem um ímã';
  static bipolar = true;

  constructor(d = {}) {
    super(d);
    this.v = d.v ?? 0.5;
    this.target = null;
    this.finger = null;
  }

  get ty0() { return this.fy + 16; }
  get ty1() { return this.fy + this.fh - 16; }

  value() { return this.v; }

  setFrom(ly) {
    let v = 1 - (ly - this.ty0) / (this.ty1 - this.ty0);
    v = clamp(v);
    if (Math.abs(v - 0.5) < 0.035) v = 0.5;
    this.v = v;
    this.target = null;
  }

  down(p, lx, ly) { this.finger = p.id; this.setFrom(ly); }
  move(p, lx, ly) { if (this.finger === p.id) this.setFrom(ly); }
  up(p) { if (this.finger === p.id) this.finger = null; }

  update(dt) {
    if (this.target !== null) {
      this.v += (this.target - this.v) * Math.min(1, dt * 7);
      if (Math.abs(this.target - this.v) < 0.002) { this.v = this.target; this.target = null; }
    }
  }

  draw(g) {
    this.drawBody(g, COLOR.graphite);
    const cx = this.fx + this.fw / 2;
    const { ty0, ty1 } = this;
    for (let i = 0; i <= 10; i++) {
      const y = ty0 + ((ty1 - ty0) * i) / 10;
      const w = i === 5 ? 14 : i % 5 === 0 ? 10 : 5;
      g.fillStyle = i === 5 ? COLOR.amber : 'rgba(228,230,231,0.35)';
      g.fillRect(cx + 9, y - 0.75, w, 1.5);
    }
    track(g, cx, ty0, ty1 - ty0);
    const hy = ty0 + (1 - this.v) * (ty1 - ty0);
    // fill from the middle, showing the deviation
    g.fillStyle = COLOR.amber;
    const mid = (ty0 + ty1) / 2;
    g.fillRect(cx - 2, Math.min(mid, hy), 4, Math.abs(mid - hy));
    const held = this.finger !== null;
    block(g, cx - 20, hy - 10, 40, 20, { face: held ? COLOR.amberLight : COLOR.amber, depth: 4, radius: 4, press: held ? 0.7 : 0 });
    g.fillStyle = COLOR.graphite;
    const o = held ? 2.8 : 0;
    for (let i = -1; i <= 1; i++) g.fillRect(cx - 9 + o, hy + i * 4 - 0.75 + o, 18, 1.5);
  }

  data() { return { v: this.v }; }
  state() { return { v: this.v }; }
  restore(e) { this.target = e.v; }
}

// ------------------------------------------------------------------
// Spring: SpringSoundObject.swift (2 Hz, almost no damping, restitution 0.6).
// Rests in the middle; pull and release it for a vibrato that dies slowly.

export class Spring extends WorkbenchObject {
  static type = 'spring';
  static w = 1;
  static h = 3;
  static label = 'mola';
  static hint = 'puxe e solte: ela vibra sozinha';
  static bipolar = true;

  constructor(d = {}) {
    super(d);
    this.my = 0.5; // 0 top, 1 bottom (normalized along the travel); not "y", which the base class uses
    this.vy = 0;
    this.k = d.k ?? 1.8; // frequency in Hz
    this.damping = d.damping ?? 0.25;
    this.range = d.range ?? 0.6; // semitones each way when it bends pitch
    this.finger = null;
  }

  get cy0() { return this.fy + 30; }
  get cy1() { return this.fy + this.fh - 14; }

  value() { return 1 - this.my; }

  yPx() { return this.cy0 + this.my * (this.cy1 - this.cy0); }

  down(p, lx, ly) {
    this.finger = { id: p.id, t: performance.now(), v: 0, off: this.yPx() - ly };
  }

  move(p, lx, ly) {
    const f = this.finger;
    if (!f || f.id !== p.id) return;
    const now = performance.now();
    const dt = Math.max(1, now - f.t) / 1000;
    const ny = clamp((ly + f.off - this.cy0) / (this.cy1 - this.cy0));
    f.v = f.v * 0.5 + ((ny - this.my) / dt) * 0.5;
    this.my = ny;
    f.t = now;
  }

  up(p) {
    if (this.finger?.id !== p.id) return;
    this.vy = clamp(this.finger.v, -12, 12);
    this.finger = null;
  }

  update(dt) {
    if (this.finger) return;
    const w = 2 * Math.PI * this.k;
    // semi-implicit integration in substeps, for stability
    const n = 4;
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      const a = -w * w * (this.my - 0.5) - this.damping * 2 * this.vy;
      this.vy += a * h;
      this.my += this.vy * h;
      if (this.my < 0) { this.my = 0; this.vy = Math.abs(this.vy) * 0.6; }
      if (this.my > 1) { this.my = 1; this.vy = -Math.abs(this.vy) * 0.6; }
    }
  }

  draw(g) {
    this.drawBody(g, COLOR.graphite);
    const cx = this.fx + this.fw / 2;
    // anchor
    g.fillStyle = COLOR.graphiteDeep;
    roundRect(g, this.fx + 8, this.fy + 8, this.fw - 16, 10, 3);
    g.fill();
    // rest line
    g.strokeStyle = 'rgba(251,176,64,0.5)';
    g.setLineDash([3, 4]);
    g.beginPath();
    const ry = this.cy0 + 0.5 * (this.cy1 - this.cy0);
    g.moveTo(this.fx + 6, ry); g.lineTo(this.fx + this.fw - 6, ry);
    g.stroke();
    g.setLineDash([]);
    // coils
    const hy = this.yPx();
    const top = this.fy + 18, end = hy - 10;
    const coils = 11;
    g.strokeStyle = COLOR.mist;
    g.lineWidth = 2;
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(cx, top);
    for (let i = 0; i <= coils * 2; i++) {
      const y = top + 4 + ((end - top - 4) * i) / (coils * 2);
      const x = cx + (i === coils * 2 ? 0 : i % 2 ? 15 : -15);
      g.lineTo(x, y);
    }
    g.stroke();
    // moving weight
    block(g, cx - 22, hy - 10, 44, 22, { face: this.finger ? COLOR.salmon : COLOR.amber, depth: 4, radius: 4 });
    g.fillStyle = COLOR.graphite;
    g.beginPath();
    g.moveTo(cx - 6, hy - 3); g.lineTo(cx + 6, hy - 3); g.lineTo(cx, hy + 5);
    g.closePath();
    g.fill();
  }

  state() { return { y: this.my, vy: this.vy }; }
  restore(e) { this.my = e.y; this.vy = e.vy; }
  data() { return { k: this.k, damping: this.damping, range: this.range }; }

  options() {
    return [
      {
        label: 'alcance na altura',
        chips: [{ label: 'vibrato', value: 0.6 }, { label: 'um tom', value: 2 }, { label: 'quinta', value: 7 }, { label: 'oitava', value: 12 }],
        current: () => this.range,
        set: (v) => { this.range = v; },
      },
      {
        label: 'rigidez',
        chips: [{ label: 'frouxa', value: 0.8 }, { label: 'média', value: 1.8 }, { label: 'dura', value: 4.5 }],
        current: () => this.k,
        set: (v) => { this.k = v; },
      },
      {
        label: 'amortecimento',
        chips: [{ label: 'quase nenhum', value: 0.04 }, { label: 'pouco', value: 0.25 }, { label: 'muito', value: 1.4 }],
        current: () => this.damping,
        set: (v) => { this.damping = v; },
      },
    ];
  }
}

// ------------------------------------------------------------------
// Wheel: RouletteSoundObject.swift (angular friction 0.2; the center button turns friction off).
// The value is the wheel's angle: spinning, it becomes a repeating ramp.

export class Wheel extends WorkbenchObject {
  static type = 'wheel';
  static w = 2;
  static h = 2;
  static label = 'roleta';
  static hint = 'gire e solte; o centro liga e desliga o atrito';

  constructor(d = {}) {
    super(d);
    this.ang = d.ang ?? 0;
    this.w0 = 0;
    this.friction = d.friction ?? true;
    this.finger = null;
    this.click = 0;
    this.prevSector = 0;
  }

  get ccx() { return this.fx + this.fw / 2; }
  get ccy() { return this.fy + this.fh / 2; }
  get radius() { return Math.min(this.fw, this.fh) / 2 - 10; }

  value() {
    const a = ((this.ang % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    return a / (Math.PI * 2);
  }

  down(p, lx, ly) {
    const dx = lx - this.ccx, dy = ly - this.ccy;
    if (Math.hypot(dx, dy) < 17) {
      this.finger = { id: p.id, center: true };
      return;
    }
    this.finger = { id: p.id, a0: Math.atan2(dy, dx), t: performance.now(), v: 0 };
    this.w0 = 0;
  }

  move(p, lx, ly) {
    const f = this.finger;
    if (!f || f.id !== p.id || f.center) return;
    const a = Math.atan2(ly - this.ccy, lx - this.ccx);
    let delta = a - f.a0;
    delta = Math.atan2(Math.sin(delta), Math.cos(delta));
    f.a0 = a;
    const now = performance.now();
    const dt = Math.max(1, now - f.t) / 1000;
    f.v = f.v * 0.5 + (delta / dt) * 0.5;
    f.t = now;
    this.ang += delta;
  }

  up(p, lx, ly) {
    const f = this.finger;
    if (!f || f.id !== p.id) return;
    if (f.center && Math.hypot(lx - this.ccx, ly - this.ccy) < 20) this.friction = !this.friction;
    else if (!f.center) this.w0 = clamp(f.v, -40, 40);
    this.finger = null;
  }

  update(dt) {
    if (!this.finger || this.finger.center) {
      this.ang += this.w0 * dt;
      if (this.friction) this.w0 *= Math.exp(-0.32 * dt);
    }
    const sector = Math.floor(this.value() * 8);
    if (sector !== this.prevSector) { this.click = 1; this.prevSector = sector; }
    this.click = Math.max(0, this.click - dt * 9);
  }

  draw(g) {
    this.drawBody(g, COLOR.graphite);
    const { ccx, ccy, radius } = this;
    g.save();
    g.translate(ccx, ccy);
    g.rotate(this.ang);
    for (let i = 0; i < 8; i++) {
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, radius, (i * Math.PI) / 4, ((i + 1) * Math.PI) / 4);
      g.closePath();
      g.fillStyle = CUBES[i % 4];
      g.fill();
      g.strokeStyle = COLOR.graphite;
      g.lineWidth = 2;
      g.stroke();
    }
    g.restore();
    g.strokeStyle = COLOR.graphiteDeep;
    g.lineWidth = 4;
    g.beginPath(); g.arc(ccx, ccy, radius + 1, 0, Math.PI * 2); g.stroke();
    // fixed pointer at the top
    const py = ccy - radius - 2 + this.click * 3;
    g.fillStyle = COLOR.mistLight;
    g.beginPath();
    g.moveTo(ccx - 7, py - 9); g.lineTo(ccx + 7, py - 9); g.lineTo(ccx, py + 6);
    g.closePath();
    g.fill();
    // center button
    const ap = this.finger?.center ? 2 : 0;
    g.fillStyle = COLOR.graphiteDeep;
    g.beginPath(); g.arc(ccx + 2, ccy + 2, 15, 0, Math.PI * 2); g.fill();
    g.fillStyle = this.friction ? COLOR.graphite : COLOR.mistLight;
    g.beginPath(); g.arc(ccx + ap, ccy + ap, 15, 0, Math.PI * 2); g.fill();
    text(g, this.friction ? '' : '∞', ccx + ap, ccy + ap + 1, { size: 17, weight: 800, color: COLOR.graphite });
  }

  data() { return { friction: this.friction }; }
  state() { return { ang: this.ang, w0: this.w0, friction: this.friction }; }
  restore(e) { this.ang = e.ang; this.w0 = e.w0; this.friction = e.friction; }
}

// ------------------------------------------------------------------
// Thermal: ThermalSoundObject.swift (heats 1.6/s under a finger, cools 0.4/s).
// New, from the "touch thermometer" sketch: moving the finger heats faster.

export class Thermal extends WorkbenchObject {
  static type = 'thermal';
  static w = 2;
  static h = 2;
  static label = 'térmico';
  static hint = 'encoste e esquente; mexer o dedo esquenta mais';

  constructor(d = {}) {
    super(d);
    this.heat = [0, 0, 0, 0];
    this.fingers = new Map();
    this.t = 0;
  }

  value() { return clamp((this.heat[0] + this.heat[1] + this.heat[2] + this.heat[3]) / 2); }

  quadrant(lx, ly) {
    return (lx > this.fx + this.fw / 2 ? 1 : 0) + (ly > this.fy + this.fh / 2 ? 2 : 0);
  }

  down(p, lx, ly) { this.fingers.set(p.id, { lx, ly, vel: 0, t: performance.now() }); }
  move(p, lx, ly) {
    const f = this.fingers.get(p.id);
    if (!f) return;
    const now = performance.now();
    const dt = Math.max(1, now - f.t) / 1000;
    f.vel = f.vel * 0.7 + (Math.hypot(lx - f.lx, ly - f.ly) / dt) * 0.3;
    f.lx = clamp(lx, this.fx, this.fx + this.fw); f.ly = clamp(ly, this.fy, this.fy + this.fh); f.t = now;
  }
  up(p) { this.fingers.delete(p.id); }

  update(dt) {
    this.t += dt;
    const touched = [0, 0, 0, 0];
    for (const f of this.fingers.values()) {
      const q = this.quadrant(f.lx, f.ly);
      touched[q] = Math.max(touched[q], 1 + Math.min(2.5, f.vel / 300));
      f.vel *= Math.exp(-dt * 4);
    }
    for (let q = 0; q < 4; q++) {
      if (touched[q]) this.heat[q] = Math.min(1, this.heat[q] + dt * 1.6 * touched[q] * 0.5);
      else this.heat[q] = Math.max(0, this.heat[q] - dt * 0.4 * 0.5);
    }
  }

  heatColor(c) {
    if (c < 0.33) return mix(COLOR.graphiteDeep, COLOR.rust, c / 0.33);
    if (c < 0.75) return mix(COLOR.rust, COLOR.amber, (c - 0.33) / 0.42);
    return mix(COLOR.amber, '#FFF1D6', (c - 0.75) / 0.25);
  }

  draw(g) {
    this.drawBody(g, COLOR.graphite);
    const m = 8, gap = 4;
    const qw = (this.fw - m * 2 - gap) / 2, qh = (this.fh - m * 2 - gap) / 2;
    for (let q = 0; q < 4; q++) {
      const x = this.fx + m + (q % 2) * (qw + gap);
      const y = this.fy + m + Math.floor(q / 2) * (qh + gap);
      roundRect(g, x, y, qw, qh, 5);
      g.fillStyle = this.heatColor(this.heat[q]);
      g.fill();
      const c = this.heat[q];
      if (c > 0.25) {
        // hot air rising
        g.save();
        roundRect(g, x, y, qw, qh, 5);
        g.clip();
        g.strokeStyle = `rgba(255,255,255,${(c - 0.25) * 0.35})`;
        g.lineWidth = 1.5;
        for (let i = 0; i < 3; i++) {
          const bx = x + qw * (0.25 + i * 0.25);
          g.beginPath();
          for (let s = 0; s <= 12; s++) {
            const yy = y + qh - (s / 12) * qh;
            const xx = bx + Math.sin(this.t * 5 + s * 0.7 + i * 2) * 3 * c;
            if (s === 0) g.moveTo(xx, yy); else g.lineTo(xx, yy);
          }
          g.stroke();
        }
        g.restore();
      }
    }
    // finger mark: a drawn fingerprint
    for (const f of this.fingers.values()) {
      g.strokeStyle = 'rgba(61,59,60,0.55)';
      g.lineWidth = 1.2;
      for (let r = 4; r < 16; r += 3) {
        g.beginPath();
        g.ellipse(f.lx, f.ly, r * 0.8, r, 0.3, 0.3, Math.PI * 2 - 0.4);
        g.stroke();
      }
    }
  }

  state() { return { heat: [...this.heat] }; }
  restore(e) { this.heat = [...e.heat]; }
}

// ------------------------------------------------------------------
// Goo: Objetos.pdf ("works like the spring, but free to move sideways too").
// The value is how far it is stretched; released, it wobbles in two dimensions.

export class Goo extends WorkbenchObject {
  static type = 'goo';
  static w = 1;
  static h = 3;
  static label = 'gosma';
  static hint = 'estique em qualquer direção e solte';

  constructor(d = {}) {
    super(d);
    this.bx = this.restX; this.by = this.restY;
    this.vx = 0; this.vy = 0;
    this.finger = null;
  }

  get ax() { return this.fx + this.fw / 2; }
  get ay() { return this.fy + 14; }
  get restX() { return this.ax; }
  get restY() { return this.fy + this.fh * 0.36; }

  value() {
    return clamp(Math.hypot(this.bx - this.restX, this.by - this.restY) / (this.fh * 0.55));
  }

  down(p, lx, ly) {
    if (Math.hypot(lx - this.bx, ly - this.by) < 34 || ly > this.ay + 10) {
      this.finger = { id: p.id, off: [this.bx - lx, this.by - ly], t: performance.now(), vx: 0, vy: 0 };
      this.vx = 0; this.vy = 0;
    }
  }

  move(p, lx, ly) {
    const f = this.finger;
    if (!f || f.id !== p.id) return;
    const now = performance.now();
    const dt = Math.max(1, now - f.t) / 1000;
    const nx = clamp(lx + f.off[0], this.fx - 26, this.fx + this.fw + 26);
    const ny = clamp(ly + f.off[1], this.ay + 8, this.fy + this.fh + 20);
    f.vx = f.vx * 0.5 + ((nx - this.bx) / dt) * 0.5;
    f.vy = f.vy * 0.5 + ((ny - this.by) / dt) * 0.5;
    this.bx = nx; this.by = ny; f.t = now;
  }

  up(p) {
    if (this.finger?.id !== p.id) return;
    this.vx = clamp(this.finger.vx, -1500, 1500);
    this.vy = clamp(this.finger.vy, -1500, 1500);
    this.finger = null;
  }

  update(dt) {
    if (this.finger) return;
    const k = 70, c = 1.1;
    const n = 3, h = dt / n;
    for (let i = 0; i < n; i++) {
      this.vx += (-k * (this.bx - this.restX) - c * this.vx) * h;
      this.vy += (-k * (this.by - this.restY) - c * this.vy) * h;
      this.bx += this.vx * h;
      this.by += this.vy * h;
    }
  }

  draw(g) {
    this.drawBody(g, COLOR.graphite);
    const { ax, ay, bx, by } = this;
    // T bar
    g.fillStyle = COLOR.graphiteDeep;
    roundRect(g, this.fx + 10, ay - 6, this.fw - 20, 8, 3);
    g.fill();
    const stretch = this.value();
    const rb = 15 - stretch * 5;
    // the body: a row of circles along a curve that lags behind the motion
    const mx = (ax + bx) / 2 - this.vx * 0.02, my = (ay + by) / 2 - this.vy * 0.02;
    g.fillStyle = COLOR.salmon;
    const steps = 22;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = (1 - t) * (1 - t) * ax + 2 * (1 - t) * t * mx + t * t * bx;
      const y = (1 - t) * (1 - t) * ay + 2 * (1 - t) * t * my + t * t * by;
      const r = 3.5 + Math.pow(t, 3) * (rb - 3.5);
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.beginPath();
    g.ellipse(bx - rb * 0.35, by - rb * 0.35, rb * 0.28, rb * 0.18, -0.6, 0, Math.PI * 2);
    g.fill();
  }

  state() { return { bx: this.bx, by: this.by, vx: this.vx, vy: this.vy }; }
  restore(e) { Object.assign(this, e); }
}
