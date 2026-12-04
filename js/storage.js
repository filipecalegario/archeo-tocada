// Saving the workbench: local storage on every change, and a share link with everything in the hash.
// Saves from before the English rename (version 1, Portuguese ids) are migrated on load by migrateSave.

const KEY = 'archeo-tocada:v2';
const OLD_KEY = 'archeo-tocada:v1';
export const SAVE_VERSION = 2;

export function saveLocal(data) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* no space, or private mode */ }
}

export function readLocal() {
  try {
    const now = localStorage.getItem(KEY);
    if (now) return migrateSave(JSON.parse(now));
    // fall back to the old key; it is left in place so a rollback still finds it
    const old = localStorage.getItem(OLD_KEY);
    return old ? migrateSave(JSON.parse(old)) : null;
  } catch { return null; }
}

// ------------------------------------------------------------------
// Migration from version 1 (Portuguese) to version 2 (English).

const TYPE = { nota: 'note', esteira: 'sequencer', corda: 'string', colisao: 'collision', slider: 'slider', mola: 'spring', roleta: 'wheel', termico: 'thermal', gosma: 'goo' };
const TIMBRE = { tocada: 'tocada', sino: 'bell', corda: 'pluck', sopro: 'wind', pele: 'drum' };
const MEDIUM = { 'vácuo': 'vacuum', 'água': 'water', mel: 'honey' };
const MATERIAL = { nylon: 'nylon', 'aço': 'steel' };
const SCALE = { maior: 'major', menor: 'minor', 'dórica': 'dorian', 'mixolídia': 'mixolydian', 'pentatônica': 'major pentatonic', 'menor pentatônica': 'minor pentatonic', 'tons inteiros': 'whole tone' };
// keys renamed in object data and scene state; anything not listed passes through untouched
const KEYS = { grau: 'degree', oitava: 'octave', pecas: 'pieces', tocando: 'playing', mult: 'speed', ponte: 'bridge', visc: 'medium', amort: 'damping', alcance: 'range', atrito: 'friction', calor: 'heat' };
const VALUES = { timbre: TIMBRE, medium: MEDIUM, material: MATERIAL };

function migrateFields(o) {
  if (!o || typeof o !== 'object') return o;
  const out = {};
  for (const [k, v] of Object.entries(o)) {
    const key = KEYS[k] ?? k;
    const map = VALUES[key];
    out[key] = map && typeof v === 'string' ? (map[v] ?? v) : v;
  }
  return out;
}

function migrateObject(o) {
  const { tipo, ...rest } = o;
  const out = migrateFields(rest);
  return { type: TYPE[tipo] ?? tipo, ...out };
}

export function migrateSave(data) {
  if (!data || typeof data !== 'object') return data;
  const old = data.v === 1 || data.objs?.some((o) => 'tipo' in o);
  if (!old) return data;
  const m = data.musica || {};
  return {
    v: SAVE_VERSION,
    music: { tonic: m.tonica, mode: SCALE[m.modo] ?? m.modo, bpm: m.bpm },
    objects: (data.objs || []).map(migrateObject),
    scenes: (data.cenas || []).map((scene) => {
      if (!scene) return scene;
      const out = {};
      for (const [id, st] of Object.entries(scene)) out[id] = migrateFields(st);
      return out;
    }),
  };
}

// ------------------------------------------------------------------
// Share links.

function b64url(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64url(txt) {
  const s = atob(txt.replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

async function compress(txt) {
  if (!window.CompressionStream) return 'j' + b64url(new TextEncoder().encode(txt));
  const stream = new Blob([txt]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  const buf = new Uint8Array(await new Response(stream).arrayBuffer());
  return 'z' + b64url(buf);
}

async function decompress(code) {
  const kind = code[0];
  const bytes = fromB64url(code.slice(1));
  if (kind === 'j') return new TextDecoder().decode(bytes);
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return await new Response(stream).text();
}

export async function linkFor(data) {
  const code = await compress(JSON.stringify(data));
  const url = new URL(location.href);
  url.hash = 'b=' + code;
  return url.toString();
}

export async function readFromLink() {
  const m = location.hash.match(/b=([\w-]+)/);
  if (!m) return null;
  try { return migrateSave(JSON.parse(await decompress(m[1]))); } catch { return null; }
}
