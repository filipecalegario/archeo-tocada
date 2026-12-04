// Drawing: everything is drawn by hand on the canvas, no images.
// The visual signature is the diagonal extrusion of the 2014 TOCADA logo:
// every object is a block with a solid graphite shadow down and to the right.
// Pressing an object sinks it into its shadow; lifting an object lengthens the shadow.

export const COLOR = {
  mist: '#E4E6E7',
  mistLight: '#F2F3F3',
  mistDark: '#CDD1D3',
  graphite: '#3D3B3C',
  graphiteDeep: '#2E2C2D',
  graphiteLight: '#5A5758',
  amber: '#FBB040',
  amberLight: '#FFD48A',
  rust: '#B5652B',
  olive: '#A68F2E',
  salmon: '#F6A07E',
};

export const CUBES = [COLOR.amber, COLOR.rust, COLOR.olive, COLOR.salmon];

export const TITLE_FONT = '"Big Shoulders Display", "Arial Narrow", sans-serif';
export const FONT = '"Recursive", system-ui, sans-serif';

export function roundRect(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// Extruded block. press: 0 (at rest) to 1 (sunk). depth: depth of the extrusion.
// Returns the offset of the face, so callers can draw on top of a pressed face.
export function block(g, x, y, w, h, { face, side = COLOR.graphite, depth = 7, press = 0, radius = 6, outline = null } = {}) {
  const d = depth;
  // extrusion: solid shape of the shifted rectangle plus the connecting parallelograms
  g.fillStyle = side;
  g.beginPath();
  g.moveTo(x + radius, y);
  g.lineTo(x + w - radius * 0.3, y);
  g.lineTo(x + w + d, y + d);
  g.lineTo(x + w + d, y + h + d - radius);
  g.quadraticCurveTo(x + w + d, y + h + d, x + w + d - radius, y + h + d);
  g.lineTo(x + d, y + h + d);
  g.lineTo(x, y + h - radius * 0.3);
  g.closePath();
  g.fill();
  const o = d * press;
  roundRect(g, x + o, y + o, w, h, radius);
  g.fillStyle = face;
  g.fill();
  if (outline) {
    g.strokeStyle = outline;
    g.lineWidth = 1.5;
    g.stroke();
  }
  return o;
}

export function text(g, t, x, y, { size = 14, weight = 500, color = COLOR.graphite, font = FONT, align = 'center', baseline = 'middle' } = {}) {
  g.font = `${weight} ${size}px ${font}`;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = baseline;
  g.fillText(t, x, y);
}

// Handwritten style note, like the annotations of the original tutorial.
// Canvas cannot reach Recursive's casual axis; the oblique (slnt axis) stands in for handwriting.
export function annotation(g, t, x, y, { size = 15, color = COLOR.graphite, align = 'left', baseline = 'middle' } = {}) {
  g.save();
  g.font = `oblique 500 ${size}px ${FONT}`;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = baseline;
  g.fillText(t, x, y);
  g.restore();
}

// Wobbly hand drawn arrow
export function handArrow(g, x1, y1, x2, y2, { color = COLOR.graphite, curve = 0.25, seed = 1 } = {}) {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  const dx = x2 - x1, dy = y2 - y1;
  const cx = mx - dy * curve, cy = my + dx * curve;
  g.save();
  g.strokeStyle = color;
  g.lineWidth = 2;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(x1, y1);
  const steps = 18;
  let px = x1, py = y1;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const bx = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * cx + t * t * x2;
    const by = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * cy + t * t * y2;
    const wobble = Math.sin(i * 2.3 + seed) * 0.8;
    g.lineTo(bx + wobble, by - wobble);
    if (i === steps - 2) { px = bx; py = by; }
  }
  g.stroke();
  const ang = Math.atan2(y2 - py, x2 - px);
  g.beginPath();
  g.moveTo(x2 - Math.cos(ang - 0.5) * 9, y2 - Math.sin(ang - 0.5) * 9);
  g.lineTo(x2, y2);
  g.lineTo(x2 - Math.cos(ang + 0.5) * 9, y2 - Math.sin(ang + 0.5) * 9);
  g.stroke();
  g.restore();
}

export function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ra = pa >> 16, ga = (pa >> 8) & 255, ba = pa & 255;
  const rb = pb >> 16, gb = (pb >> 8) & 255, bb = pb & 255;
  const r = Math.round(ra + (rb - ra) * t), gg = Math.round(ga + (gb - ga) * t), bl = Math.round(ba + (bb - ba) * t);
  return `rgb(${r},${gg},${bl})`;
}

export function clamp(v, a = 0, b = 1) {
  return v < a ? a : v > b ? b : v;
}
