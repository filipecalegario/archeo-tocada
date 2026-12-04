// The workbench: grid, occupancy, adjacency and the links between modulators and sources.
// The spatial rule comes from PlayScene.swift: the side where a modulator touches decides what it does.

import { CELL, COLS, ROWS } from './objects/base.js';
import { COLOR, roundRect, clamp, FONT } from './draw.js';
import { t } from './i18n/index.js';

// label is a key in js/i18n
export const SIDES = {
  top: { param: 'volume', label: 'link.volume', default: 0.85 },
  bottom: { param: 'pitch', label: 'link.pitch', default: 0.5 },
  left: { param: 'space', label: 'link.space', default: 0.18 },
  right: { param: 'brightness', label: 'link.brightness', default: 0.86 },
};

export class Workbench {
  constructor() {
    this.objects = [];
    this.links = [];
  }

  fits(obj, gx, gy, ignore = obj) {
    if (gx < 0 || gy < 0 || gx + obj.w > COLS || gy + obj.h > ROWS) return false;
    for (const o of this.objects) {
      if (o === ignore || o.floating) continue;
      if (gx < o.gx + o.w && o.gx < gx + obj.w && gy < o.gy + o.h && o.gy < gy + obj.h) return false;
    }
    return true;
  }

  // finds the free spot closest to (gx, gy)
  freeSpotNear(obj, gx, gy) {
    let best = null, dist = Infinity;
    for (let y = 0; y <= ROWS - obj.h; y++) {
      for (let x = 0; x <= COLS - obj.w; x++) {
        if (!this.fits(obj, x, y)) continue;
        const d = (x - gx) ** 2 + (y - gy) ** 2;
        if (d < dist) { dist = d; best = { gx: x, gy: y }; }
      }
    }
    return best;
  }

  add(o) { this.objects.push(o); this.link(); }

  remove(o) {
    const i = this.objects.indexOf(o);
    if (i >= 0) this.objects.splice(i, 1);
    o.dispose();
    this.link();
  }

  find(id) { return this.objects.find((o) => o.id === id); }

  at(px, py) {
    for (let i = this.objects.length - 1; i >= 0; i--) {
      const o = this.objects[i];
      if (!o.floating && o.contains(px, py)) return o;
    }
    return null;
  }

  link() {
    const objs = this.objects.filter((o) => !o.floating);
    for (const o of this.objects) o.sides = { top: [], bottom: [], left: [], right: [] };
    this.links = [];
    const sources = objs.filter((o) => o.role === 'source');
    const mods = objs.filter((o) => o.role === 'modulator');
    for (const s of sources) {
      for (const m of mods) {
        const sx0 = Math.max(s.gx, m.gx), sx1 = Math.min(s.gx + s.w, m.gx + m.w);
        const sy0 = Math.max(s.gy, m.gy), sy1 = Math.min(s.gy + s.h, m.gy + m.h);
        let side = null, x, y;
        if (sx1 > sx0 && m.gy + m.h === s.gy) { side = 'top'; x = (sx0 + sx1) / 2; y = s.gy; }
        else if (sx1 > sx0 && m.gy === s.gy + s.h) { side = 'bottom'; x = (sx0 + sx1) / 2; y = m.gy; }
        else if (sy1 > sy0 && m.gx + m.w === s.gx) { side = 'left'; x = s.gx; y = (sy0 + sy1) / 2; }
        else if (sy1 > sy0 && m.gx === s.gx + s.w) { side = 'right'; x = m.gx; y = (sy0 + sy1) / 2; }
        if (side) {
          s.sides[side].push(m);
          this.links.push({ s, m, side, x: x * CELL, y: y * CELL, pulse: 0, last: m.value() });
        }
      }
    }
  }

  // audio parameters of a source, from the modulators touching it
  params(s) {
    const mean = (arr, f) => arr.reduce((a, m) => a + f(m), 0) / arr.length;
    const S = s.sides;
    return {
      volume: S.top.length ? mean(S.top, (m) => m.value()) : SIDES.top.default,
      pitch: S.bottom.length ? mean(S.bottom, (m) => (m.constructor.bipolar ? (m.value() - 0.5) * 2 * (m.range ?? 12) : m.value() * (m.range ?? 12))) : 0,
      space: S.left.length ? mean(S.left, (m) => m.value()) : SIDES.left.default,
      brightness: S.right.length ? mean(S.right, (m) => m.value()) : SIDES.right.default,
    };
  }

  drawBackground(g) {
    g.fillStyle = COLOR.mist;
    g.fillRect(-CELL, -CELL, (COLS + 2) * CELL, (ROWS + 2) * CELL);
    // small grid crosses
    g.fillStyle = COLOR.mistDark;
    for (let y = 0; y <= ROWS; y++) {
      for (let x = 0; x <= COLS; x++) {
        g.fillRect(x * CELL - 4, y * CELL - 0.75, 8, 1.5);
        g.fillRect(x * CELL - 0.75, y * CELL - 4, 1.5, 8);
      }
    }
  }

  // footprint: where the carried object will land
  drawFootprint(g, obj, gx, gy, ok) {
    g.save();
    g.strokeStyle = ok ? COLOR.graphite : COLOR.rust;
    g.fillStyle = ok ? 'rgba(251,176,64,0.18)' : 'rgba(181,101,43,0.12)';
    g.setLineDash([6, 5]);
    g.lineWidth = 1.5;
    roundRect(g, gx * CELL + 3, gy * CELL + 3, obj.w * CELL - 6, obj.h * CELL - 6, 8);
    g.fill();
    g.stroke();
    g.restore();
  }

  drawLinks(g, dt) {
    g.save();
    for (const ln of this.links) {
      const v = ln.m.value();
      if (Math.abs(v - ln.last) > 0.004) ln.pulse = 1;
      ln.last = v;
      ln.pulse = Math.max(0, ln.pulse - dt * 1.5);
      const horizontal = ln.side === 'top' || ln.side === 'bottom';
      g.font = `600 11px ${FONT}`;
      const label = t(SIDES[ln.side].label);
      // the plate grows with its label, which is longer in some languages
      const w = Math.max(66, Math.ceil(g.measureText(label).width) + 18), h = 18;
      const x = ln.x - w / 2;
      const y = ln.y - h / 2 - (horizontal ? 1.5 : 0);
      // the link: a small plate across the gap
      g.fillStyle = COLOR.graphiteDeep;
      roundRect(g, x + 2, y + 2, w, h, 9);
      g.fill();
      g.fillStyle = ln.pulse > 0.02 ? COLOR.amberLight : COLOR.mistLight;
      roundRect(g, x, y, w, h, 9);
      g.fill();
      // value bar
      const bv = ln.side === 'bottom' && ln.m.constructor.bipolar ? Math.abs(v - 0.5) * 2 : v;
      g.fillStyle = COLOR.amber;
      roundRect(g, x + 2, y + 2, Math.max(4, (w - 4) * clamp(bv)), h - 4, 7);
      g.fill();
      g.fillStyle = COLOR.graphite;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(label, x + w / 2, y + h / 2 + 0.5);
    }
    g.restore();
  }
}
