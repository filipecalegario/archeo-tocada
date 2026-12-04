// Tocada: the workbench. Ties together the audio engine, objects, multitouch input, scenes, gesture loop and drawing.
// Every visible text comes from js/i18n through t().

import { engine } from './audio.js';
import { music, NOTE_NAMES, SCALES, setTempo, beatAt } from './music.js';
import { Workbench, SIDES } from './workbench.js';
import { CELL, COLS, ROWS } from './objects/base.js';
import { TYPES, create } from './objects/index.js';
import { Note } from './objects/sources.js';
import { GestureLoop } from './loop.js';
import { COLOR, CUBES, roundRect, annotation, handArrow, clamp, FONT } from './draw.js';
import { buildDrawer, openPopover, closePopover, openPopoverObject, refreshPopover, notify } from './ui.js';
import { t, LANGUAGES, language, setLanguage, initialLanguage, onLanguageChange } from './i18n/index.js';
import { saveLocal, readLocal, linkFor, readFromLink, migrateSave, SAVE_VERSION } from './storage.js';

const $ = (s) => document.querySelector(s);
const canvas = $('#canvas');
const g = canvas.getContext('2d');
const drawer = $('#drawer');
const logo = $('#logo');

const workbench = new Workbench();
const loop = new GestureLoop();
let ripples = [];
let help = false;
let scenes = [null, null, null, null];
let currentScene = -1;
let dirty = false;
let lastSaved = 0;
const now = () => performance.now() / 1000;
if (new URLSearchParams(location.search).has('debug')) window.tocada = { engine, workbench, loop, music, migrateSave };

// what objects can reach: the clock, sound and ripples
const env = {
  get on() { return engine.ready; },
  get now() { return now(); },
  play(obj, midi, options) {
    if (!engine.ready) return null;
    if (!obj.channel) {
      obj.channel = engine.createChannel();
      obj.channel.adjust(workbench.params(obj));
    }
    return engine.play(obj.channel, obj.timbre, midi, options);
  },
  ripple(x, y, f = 0.6) {
    if (ripples.length < 40) ripples.push({ x, y, f, t: 0 });
  },
};

// ---------- initial patch ----------

const INITIAL = {
  v: SAVE_VERSION,
  music: { tonic: 9, mode: 'minor pentatonic', bpm: 92 },
  objects: [
    { type: 'sequencer', gx: 1, gy: 1, timbre: 'drum', playing: false, pieces: [{ s: 0, r: 7 }, { s: 3, r: 5 }, { s: 6, r: 7 }, { s: 8, r: 4 }, { s: 10, r: 6 }, { s: 11, r: 7 }, { s: 14, r: 2 }] },
    { type: 'slider', gx: 5, gy: 1, v: 0.62 },
    { type: 'collision', gx: 1, gy: 5, timbre: 'bell' },
    { type: 'wheel', gx: 4, gy: 5, ang: 4.7 },
    { type: 'note', gx: 7, gy: 3, degree: 0 },
    { type: 'note', gx: 8, gy: 3, degree: 1 },
    { type: 'note', gx: 9, gy: 3, degree: 2 },
    { type: 'note', gx: 10, gy: 3, degree: 3 },
    { type: 'note', gx: 11, gy: 3, degree: 4 },
    { type: 'thermal', gx: 7, gy: 4 },
    { type: 'spring', gx: 9, gy: 4 },
    { type: 'goo', gx: 11, gy: 5 },
    { type: 'string', gx: 12, gy: 6 },
  ],
  scenes: [null, null, null, null],
};

function serialize() {
  return {
    v: SAVE_VERSION,
    music: { ...music },
    objects: workbench.objects.map((o) => o.serialize()),
    scenes,
  };
}

function load(data) {
  for (const o of workbench.objects) o.dispose();
  workbench.objects = [];
  loop.clear(dispatch);
  Object.assign(music, data.music || {});
  if (!SCALES[music.mode]) music.mode = 'major';
  setTempo(music.bpm);
  for (const d of data.objects || []) {
    const o = create(d);
    if (o && workbench.fits(o, o.gx, o.gy)) workbench.objects.push(o);
  }
  scenes = Array.isArray(data.scenes) && data.scenes.length === 4 ? data.scenes : [null, null, null, null];
  currentScene = -1;
  workbench.link();
  syncBar();
}

function markDirty() { dirty = true; }

// ---------- stage and coordinates ----------

let scale = 1, ox = 0, oy = 0, dpr = 1, width = 0, height = 0;

function resize() {
  const r = canvas.getBoundingClientRect();
  dpr = Math.min(2.5, window.devicePixelRatio || 1);
  width = r.width; height = r.height;
  canvas.width = Math.round(r.width * dpr);
  canvas.height = Math.round(r.height * dpr);
  const W = COLS * CELL + 36, H = ROWS * CELL + 36;
  scale = Math.min(r.width / W, r.height / H);
  ox = (r.width - COLS * CELL * scale) / 2;
  oy = (r.height - ROWS * CELL * scale) / 2;
}
new ResizeObserver(resize).observe(canvas);

function toStage(e) {
  const r = canvas.getBoundingClientRect();
  return [(e.clientX - r.left - ox) / scale, (e.clientY - r.top - oy) / scale];
}

// ---------- input ----------

const pointers = new Map();
let lastGrip = { obj: null, t: 0 };

function wake() {
  if (!engine.ready) {
    engine.start();
    notify(t('message.woke'));
  } else engine.start();
}

function send(type, obj, p, px, py) {
  const lx = px - obj.x, ly = py - obj.y;
  obj[type](p, lx, ly, env);
  loop.record(type, obj, lx, ly, p.id, now());
  markDirty();
}

// replays one loop event through a ghost finger
function dispatch(e) {
  const obj = workbench.find(e.id);
  const pid = 'g' + e.pid;
  if (!obj || obj.floating) return;
  obj[e.type]({ id: pid, ghost: true }, e.lx, e.ly, env);
  loop.ghosts.set(pid, { id: e.id, lx: e.lx, ly: e.ly, alive: e.type !== 'up', t: now() });
}

function gripAt(px, py) {
  for (let i = workbench.objects.length - 1; i >= 0; i--) {
    const o = workbench.objects[i];
    if (!o.floating && o.onGrip(px, py)) return o;
  }
  return null;
}

function overDrawer(e) {
  return e.clientY > drawer.getBoundingClientRect().top;
}

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  wake();
  if (openPopoverObject()) { closePopover(); return; }
  const [px, py] = toStage(e);
  const grip = gripAt(px, py);
  const obj = grip || workbench.at(px, py);
  if (e.button === 2) {
    if (obj) openPopover(obj, e.clientX, e.clientY, popoverHandlers);
    return;
  }
  try { canvas.setPointerCapture(e.pointerId); } catch { /* ok */ }
  if (grip) {
    const t = now();
    if (lastGrip.obj === grip && t - lastGrip.t < 0.38) {
      lastGrip = { obj: null, t: 0 };
      openPopover(grip, e.clientX, e.clientY, popoverHandlers);
      return;
    }
    lastGrip = { obj: grip, t };
    startCarry(grip, e, px - grip.x, py - grip.y, false);
    return;
  }
  if (obj) {
    const p = { id: e.pointerId, pressure: e.pointerType === 'pen' ? e.pressure : null };
    pointers.set(e.pointerId, { mode: 'play', obj, p });
    send('down', obj, p, px, py);
  }
});

function startCarry(obj, e, dx, dy, isNew) {
  const entry = { mode: 'carry', obj, dx, dy, isNew, x0: e.clientX, y0: e.clientY, moved: false, gx0: obj.gx, gy0: obj.gy, holdTimer: null };
  pointers.set(e.pointerId, entry);
  if (!isNew) {
    // holding the grip without moving opens the options
    entry.holdTimer = setTimeout(() => {
      if (!entry.moved) {
        pointers.delete(e.pointerId);
        openPopover(obj, e.clientX, e.clientY, popoverHandlers);
      }
    }, 520);
  }
}

window.addEventListener('pointermove', (e) => {
  const entry = pointers.get(e.pointerId);
  if (!entry) return;
  const [px, py] = toStage(e);
  if (entry.mode === 'carry') {
    if (!entry.moved && Math.hypot(e.clientX - entry.x0, e.clientY - entry.y0) > 5) {
      entry.moved = true;
      clearTimeout(entry.holdTimer);
      entry.obj.dispose();
      entry.obj.floating = { x: entry.obj.x, y: entry.obj.y };
      workbench.link();
    }
    if (entry.moved) {
      entry.obj.floating = { x: px - entry.dx, y: py - entry.dy };
      drawer.dataset.receiving = String(overDrawer(e));
    }
    return;
  }
  const obj = entry.obj;
  // slide from one note to its neighbor (touchesMoved in the original PlayScene)
  if (obj instanceof Note && !obj.contains(px, py)) {
    const target = workbench.at(px, py);
    if (target instanceof Note) {
      send('up', obj, entry.p, px, py);
      entry.obj = target;
      send('down', target, entry.p, px, py);
    }
    return;
  }
  send('move', obj, entry.p, px, py);
});

function finish(e) {
  const entry = pointers.get(e.pointerId);
  if (!entry) return;
  pointers.delete(e.pointerId);
  const [px, py] = toStage(e);
  if (entry.mode === 'carry') {
    clearTimeout(entry.holdTimer);
    drawer.dataset.receiving = 'false';
    drop(entry, e);
    return;
  }
  send('up', entry.obj, entry.p, px, py);
}
window.addEventListener('pointerup', finish);
window.addEventListener('pointercancel', finish);

function drop(entry, e) {
  const obj = entry.obj;
  if (!entry.moved) {
    if (entry.isNew) addNearCenter(obj.constructor.type);
    return;
  }
  const onWorkbench = workbench.objects.includes(obj);
  if (overDrawer(e)) {
    obj.floating = null;
    if (onWorkbench) workbench.remove(obj);
    notify(t('message.returned', obj.constructor.label));
    markDirty();
    return;
  }
  const gx = Math.round(obj.floating.x / CELL), gy = Math.round(obj.floating.y / CELL);
  obj.floating = null;
  if (workbench.fits(obj, gx, gy)) {
    obj.gx = gx; obj.gy = gy;
  } else if (entry.isNew) {
    const spot = workbench.freeSpotNear(obj, gx, gy);
    if (!spot) { notify(t('message.noSpace')); return; }
    obj.gx = spot.gx; obj.gy = spot.gy;
  } else {
    obj.gx = entry.gx0; obj.gy = entry.gy0;
  }
  if (!onWorkbench) workbench.add(obj); else workbench.link();
  if (entry.isNew) wake();
  markDirty();
}

function pickFromDrawer(type, e) {
  const obj = new TYPES[type]({});
  startCarry(obj, e, obj.W / 2, obj.H / 2, true);
}

function addNearCenter(type) {
  const obj = new TYPES[type]({});
  const spot = workbench.freeSpotNear(obj, Math.floor((COLS - obj.w) / 2), Math.floor((ROWS - obj.h) / 2));
  if (!spot) { notify(t('message.noSpace')); return; }
  obj.gx = spot.gx; obj.gy = spot.gy;
  workbench.add(obj);
  wake();
  notify(t('message.added', obj.constructor.label));
  markDirty();
}

const popoverHandlers = {
  onChange: markDirty,
  onRemove: (obj) => { workbench.remove(obj); markDirty(); },
};

// ---------- top bar ----------

const tonicSelect = $('#tonic'), modeSelect = $('#mode'), bpmInput = $('#bpm');
NOTE_NAMES.forEach((n, i) => tonicSelect.add(new Option(n, String(i))));
Object.keys(SCALES).forEach((m) => modeSelect.add(new Option(t(`scale.${m}`), m)));

function syncBar() {
  tonicSelect.value = String(music.tonic);
  modeSelect.value = music.mode;
  bpmInput.value = String(music.bpm);
  drawScenes();
}

tonicSelect.addEventListener('change', () => { music.tonic = Number(tonicSelect.value); markDirty(); });
modeSelect.addEventListener('change', () => { music.mode = modeSelect.value; markDirty(); });
bpmInput.addEventListener('change', () => {
  setTempo(clamp(Math.round(Number(bpmInput.value) || 96), 40, 220));
  bpmInput.value = String(music.bpm);
  markDirty();
});

// gesture loop
const loopButton = $('#loop'), loopLabel = $('#loop-label');
function toggleLoop() {
  wake();
  const t = now();
  if (loop.state === 'empty') loop.arm();
  else if (loop.state === 'armed' || loop.state === 'recording') loop.close(t);
  else loop.clear(dispatch);
  refreshLoopButton();
}
function refreshLoopButton() {
  const s = loop.state;
  loopButton.dataset.state = s;
  loopLabel.textContent = s === 'empty' ? t('bar.loop')
    : s === 'armed' ? t('bar.loop.armed')
      : s === 'recording' ? t('bar.loop.recording')
        : t('bar.loop.playing', loop.bars);
  loopButton.title = t(s === 'playing' ? 'bar.loop.titlePlaying' : 'bar.loop.title');
}
loopButton.addEventListener('click', toggleLoop);

// audio recording
const recordButton = $('#record'), recordLabel = $('#record-label');
let recording = false, recordStart = 0;
recordButton.addEventListener('click', async () => {
  wake();
  if (!recording) {
    if (!engine.startRecording()) { notify(t('message.noRecording')); return; }
    recording = true;
    recordStart = now();
    recordButton.dataset.state = 'recording';
  } else {
    recording = false;
    recordButton.dataset.state = '';
    recordLabel.textContent = t('bar.record');
    const blob = await engine.stopRecording();
    if (!blob) return;
    const ext = blob.type.includes('mp4') ? 'm4a' : blob.type.includes('ogg') ? 'ogg' : 'webm';
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `tocada-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.${ext}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    notify(t('message.recordingSaved'));
  }
});

// share link
$('#link').addEventListener('click', async () => {
  const url = await linkFor(serialize());
  try {
    await navigator.clipboard.writeText(url);
    notify(t('message.linkCopied'));
  } catch {
    history.replaceState(null, '', url);
    notify(t('message.linkInAddressBar'));
  }
});

// help overlay
const helpButton = $('#help');
function toggleHelp(v = !help) {
  help = v;
  helpButton.setAttribute('aria-pressed', String(help));
}
helpButton.addEventListener('click', () => toggleHelp());

// scenes: the four cubes of the logo are the four slots of the original SavedStateManager
const scenesBox = $('#scenes');
const sceneButtons = [];
for (let i = 0; i < 4; i++) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'scene';
  b.style.setProperty('--color', CUBES[i]);
  let holdTimer = null, held = false;
  b.addEventListener('pointerdown', () => {
    held = false;
    holdTimer = setTimeout(() => { held = true; storeScene(i); }, 550);
  });
  b.addEventListener('pointerup', () => clearTimeout(holdTimer));
  b.addEventListener('pointerleave', () => clearTimeout(holdTimer));
  b.addEventListener('click', (e) => {
    if (held) return;
    if (e.shiftKey || !scenes[i]) storeScene(i);
    else recallScene(i);
  });
  b.addEventListener('contextmenu', (e) => e.preventDefault());
  scenesBox.append(b);
  sceneButtons.push(b);
}

function drawScenes() {
  sceneButtons.forEach((b, i) => {
    b.dataset.filled = String(!!scenes[i]);
    b.dataset.current = String(currentScene === i);
    b.setAttribute('aria-label', t(scenes[i] ? 'scene.filled' : 'scene.empty', i + 1));
    b.title = b.getAttribute('aria-label');
  });
}

function storeScene(i) {
  const scene = {};
  for (const o of workbench.objects) {
    const s = o.state();
    if (s) scene[o.id] = s;
  }
  scenes[i] = scene;
  currentScene = i;
  drawScenes();
  notify(t('scene.stored', i + 1));
  markDirty();
}

function recallScene(i) {
  const scene = scenes[i];
  if (!scene) return;
  for (const o of workbench.objects) if (scene[o.id]) o.restore(scene[o.id]);
  currentScene = i;
  drawScenes();
  notify(t('scene.recalled', i + 1), 1000);
}

// keyboard
window.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
  if (e.key === 'Escape') { closePopover(); toggleHelp(false); return; }
  if (e.key === '?' || e.key === '/') { toggleHelp(); return; }
  if (e.key === 'l' || e.key === 'L') { toggleLoop(); return; }
  if (e.code === 'Space') {
    e.preventDefault();
    wake();
    const sequencers = workbench.objects.filter((o) => o.constructor.type === 'sequencer');
    const anyOn = sequencers.some((o) => o.playing || o.waiting);
    for (const o of sequencers) o.toggle(!anyOn);
    markDirty();
    return;
  }
  const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code);
  if (n >= 0) {
    if (e.shiftKey) storeScene(n); else recallScene(n);
  }
});

document.addEventListener('pointerdown', (e) => {
  const pop = $('#popover');
  if (!pop.hidden && !pop.contains(e.target) && e.target !== canvas) closePopover();
});

// ---------- drawing ----------

function draw(dt, t) {
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = COLOR.mist;
  g.fillRect(0, 0, width, height);
  g.translate(ox, oy);
  g.scale(scale, scale);

  workbench.drawBackground(g);

  // footprint of the carried object
  for (const entry of pointers.values()) {
    if (entry.mode === 'carry' && entry.obj.floating) {
      const gx = Math.round(entry.obj.floating.x / CELL), gy = Math.round(entry.obj.floating.y / CELL);
      workbench.drawFootprint(g, entry.obj, gx, gy, workbench.fits(entry.obj, gx, gy));
    }
  }

  // sound ripples on the workbench
  g.lineWidth = 1.5;
  for (const r of ripples) {
    r.t += dt;
    const k = r.t / 1.1;
    g.strokeStyle = `rgba(61,59,60,${(1 - k) * 0.22 * (0.4 + r.f)})`;
    g.beginPath();
    g.arc(r.x, r.y, 18 + r.t * 150, 0, Math.PI * 2);
    g.stroke();
  }
  ripples = ripples.filter((r) => r.t < 1.1);

  const placed = workbench.objects.filter((o) => !o.floating).sort((a, b) => (a.gy - b.gy) || (a.gx - b.gx));
  for (const o of placed) {
    g.save();
    g.translate(o.x, o.y);
    o.draw(g, env);
    o.drawGrip(g);
    g.restore();
  }

  workbench.drawLinks(g, dt);

  // ghost fingers of the gesture loop
  for (const [pid, f] of loop.ghosts) {
    const obj = workbench.find(f.id);
    if (!obj) continue;
    const age = t - f.t;
    if (!f.alive && age > 0.4) { loop.ghosts.delete(pid); continue; }
    const a = f.alive ? 0.9 : 0.9 * (1 - age / 0.4);
    g.strokeStyle = `rgba(61,59,60,${a})`;
    g.fillStyle = `rgba(251,176,64,${a * 0.35})`;
    g.lineWidth = 2;
    g.setLineDash([4, 3]);
    g.beginPath();
    g.arc(obj.x + f.lx, obj.y + f.ly, 13, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.setLineDash([]);
  }

  // objects being carried
  for (const entry of pointers.values()) {
    if (entry.mode === 'carry' && entry.obj.floating) {
      const o = entry.obj;
      g.save();
      g.translate(o.x, o.y);
      g.globalAlpha = 0.96;
      o.draw(g, env);
      o.drawGrip(g);
      g.restore();
    }
  }

  // loop progress sweeps the button itself
  if (loop.state === 'playing') loopButton.style.setProperty('--phase', loop.phase(t).toFixed(3));
  else if (loop.state === 'recording') { const b = beatAt(t); loopButton.style.setProperty('--phase', (b - Math.floor(b)).toFixed(3)); }

  if (help) drawHelp();
  if (!workbench.objects.length) {
    annotation(g, t('canvas.empty'), COLS * CELL / 2, ROWS * CELL / 2 - 20, { size: 22, align: 'center' });
    handArrow(g, COLS * CELL / 2, ROWS * CELL / 2 + 4, COLS * CELL / 2 - 30, ROWS * CELL + 10, { seed: 3 });
  }
  if (!engine.ready) drawWakeInvite();
}

function drawWakeInvite() {
  g.fillStyle = 'rgba(228,230,231,0.72)';
  g.fillRect(-CELL, -CELL, (COLS + 2) * CELL, (ROWS + 2) * CELL);
  const cx = COLS * CELL / 2, cy = ROWS * CELL / 2;
  g.fillStyle = COLOR.graphite;
  roundRect(g, cx - 220 + 8, cy - 46 + 8, 440, 92, 10);
  g.fill();
  g.fillStyle = COLOR.mistLight;
  roundRect(g, cx - 220, cy - 46, 440, 92, 10);
  g.fill();
  annotation(g, t('canvas.wake'), cx, cy - 10, { size: 20, align: 'center' });
  g.font = `400 14px ${FONT}`;
  g.fillStyle = COLOR.graphite;
  g.textAlign = 'center';
  g.fillText(t('canvas.wakeNote'), cx, cy + 20);
}

function wrap(txt, maxWidth) {
  const lines = [];
  let line = '';
  for (const word of txt.split(' ')) {
    const attempt = line ? line + ' ' + word : word;
    if (line && g.measureText(attempt).width > maxWidth) { lines.push(line); line = word; }
    else line = attempt;
  }
  if (line) lines.push(line);
  return lines;
}

const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

function drawHelp() {
  g.save();
  g.font = `oblique 500 13px ${FONT}`;
  const taken = workbench.objects.filter((o) => !o.floating).map((o) => ({ x: o.x, y: o.y, w: o.W, h: o.H }));
  const stage = { x: -CELL * 0.4, y: -CELL * 0.4, w: COLS * CELL + CELL * 0.8, h: ROWS * CELL + CELL * 0.8 };
  const inside = (r) => r.x >= stage.x && r.y >= stage.y && r.x + r.w <= stage.x + stage.w && r.y + r.h <= stage.y + stage.h;
  const seen = new Set();
  // one note per object type, in the first free place around it
  for (const o of workbench.objects) {
    const T = o.constructor;
    if (o.floating || seen.has(T.type)) continue;
    seen.add(T.type);
    const maxWidth = Math.max(150, Math.min(230, o.W));
    const lines = wrap(T.hint, maxWidth);
    const w = Math.max(...lines.map((l) => g.measureText(l).width)) + 14;
    const h = lines.length * 17 + 8;
    const candidates = [
      { x: o.x, y: o.y - h - 6 },
      { x: o.x, y: o.y + o.H + 4 },
      { x: o.x + o.W + 6, y: o.y + 4 },
      { x: o.x - w - 6, y: o.y + 4 },
      { x: o.x + o.W - w, y: o.y - h - 6 },
      { x: o.x + o.W - w, y: o.y + o.H + 4 },
    ].map((c) => ({ ...c, w, h }));
    const r = candidates.find((c) => inside(c) && !taken.some((q) => overlaps(c, q))) || candidates[0];
    taken.push(r);
    g.fillStyle = 'rgba(242,243,243,0.94)';
    roundRect(g, r.x, r.y, r.w, r.h, 6);
    g.fill();
    g.strokeStyle = 'rgba(61,59,60,0.35)';
    g.lineWidth = 1;
    g.stroke();
    lines.forEach((l, i) => annotation(g, l, r.x + 7, r.y + 4 + 8.5 + i * 17, { size: 13 }));
  }
  // diagram of the links, in the first free gap of the workbench
  const dw = 230, dh = 160;
  let spot = null;
  for (let gy = ROWS - 2; gy >= 0 && !spot; gy--) {
    for (let gx = COLS - 3; gx >= 0 && !spot; gx--) {
      const c = { x: gx * CELL + (CELL * 3 - dw) / 2, y: gy * CELL + (CELL * 2 - dh) / 2, w: dw, h: dh };
      if (!taken.some((q) => overlaps(c, q))) spot = c;
    }
  }
  if (spot) {
    const bx = spot.x + dw / 2 - 40, by = spot.y + 58;
    g.fillStyle = COLOR.mistLight;
    roundRect(g, spot.x, spot.y, dw, dh, 10);
    g.fill();
    g.strokeStyle = COLOR.graphite;
    g.lineWidth = 1.5;
    g.stroke();
    g.fillStyle = COLOR.amber;
    roundRect(g, bx + 20, by + 8, 40, 40, 5);
    g.fill();
    annotation(g, t('help.source'), bx + 40, by + 28, { size: 12, align: 'center' });
    annotation(g, t(SIDES.top.label), bx + 40, by - 6, { size: 13, align: 'center' });
    annotation(g, t(SIDES.bottom.label), bx + 40, by + 62, { size: 13, align: 'center' });
    annotation(g, t(SIDES.left.label), bx + 12, by + 28, { size: 13, align: 'right' });
    annotation(g, t(SIDES.right.label), bx + 68, by + 28, { size: 13, align: 'left' });
    annotation(g, t('help.side'), bx + 40, spot.y + 18, { size: 12, align: 'center' });
    annotation(g, t('help.grip'), bx + 40, spot.y + dh - 16, { size: 12, align: 'center' });
  }
  g.restore();
}

// the logo's extrusion breathes with the sound
let logoDepth = -1, smoothLevel = 0;
function updateLogo() {
  const n = engine.ready ? engine.level() : 0;
  smoothLevel = smoothLevel * 0.85 + n * 0.15;
  const depth = Math.round(4 + clamp(smoothLevel * 40, 0, 9));
  if (depth === logoDepth) return;
  logoDepth = depth;
  const layers = [];
  for (let i = 1; i <= depth; i++) layers.push(`${i}px ${i}px 0 ${COLOR.graphite}`);
  logo.style.textShadow = layers.join(', ');
}

// ---------- main loop ----------

let prevT = now();
let shownLoopState = null;
function frame() {
  const t = now();
  const dt = Math.min(0.05, Math.max(0, t - prevT));
  prevT = t;
  loop.update(t, dispatch);
  for (const o of workbench.objects) {
    o.update(dt, env);
    o.lift += ((o.floating ? 1 : 0) - o.lift) * Math.min(1, dt * 14);
  }
  for (const entry of pointers.values()) {
    if (entry.mode === 'carry' && !workbench.objects.includes(entry.obj)) {
      entry.obj.lift += ((entry.obj.floating ? 1 : 0) - entry.obj.lift) * Math.min(1, dt * 14);
    }
  }
  if (engine.ready) {
    for (const o of workbench.objects) {
      if (o.channel && !o.floating) o.channel.adjust(workbench.params(o));
    }
  }
  if (recording) recordLabel.textContent = t('bar.record.stop', Math.floor(t - recordStart));
  if (loop.state !== shownLoopState) { shownLoopState = loop.state; refreshLoopButton(); }
  draw(dt, t);
  updateLogo();
  if (dirty && t - lastSaved > 1.2) {
    saveLocal(serialize());
    dirty = false;
    lastSaved = t;
  }
  requestAnimationFrame(frame);
}

// ---------- language ----------

const languageSelect = $('#language');
for (const [code, { name }] of Object.entries(LANGUAGES)) languageSelect.add(new Option(name, code));
languageSelect.addEventListener('change', () => setLanguage(languageSelect.value));

// refreshes the DOM parts built in code; canvas text follows on the next frame
function applyLanguage() {
  languageSelect.value = language();
  [...modeSelect.options].forEach((o) => { o.text = t(`scale.${o.value}`); });
  drawer.dataset.drop = t('drawer.drop');
  buildDrawer({ onPick: pickFromDrawer, onAdd: addNearCenter });
  refreshLoopButton();
  if (!recording) recordLabel.textContent = t('bar.record');
  drawScenes();
  refreshPopover();
}
onLanguageChange(applyLanguage);

// ---------- start ----------

async function start() {
  const fromLink = await readFromLink();
  const data = fromLink || readLocal() || INITIAL;
  load(data);
  // save right away under the current key, so a migrated save is stored in the new format
  if (fromLink) history.replaceState(null, '', location.pathname + location.search);
  if (fromLink || data !== INITIAL) saveLocal(serialize());
  setLanguage(initialLanguage(), { remember: false });
  resize();
  requestAnimationFrame(frame);
  document.fonts?.ready.then(() => buildDrawer({ onPick: pickFromDrawer, onAdd: addNearCenter }));
}

start();
