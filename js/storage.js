// Guardar a bancada: localStorage a cada mudança e um link compartilhável com tudo no hash.

const CHAVE = 'archeo-tocada:v1';

export function salvarLocal(dados) {
  try { localStorage.setItem(CHAVE, JSON.stringify(dados)); } catch { /* sem espaço ou modo privado */ }
}

export function lerLocal() {
  try { return JSON.parse(localStorage.getItem(CHAVE) || 'null'); } catch { return null; }
}

function b64url(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function deB64url(txt) {
  const s = atob(txt.replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

async function comprimir(txt) {
  if (!window.CompressionStream) return 'j' + b64url(new TextEncoder().encode(txt));
  const stream = new Blob([txt]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  const buf = new Uint8Array(await new Response(stream).arrayBuffer());
  return 'z' + b64url(buf);
}

async function descomprimir(cod) {
  const tipo = cod[0];
  const bytes = deB64url(cod.slice(1));
  if (tipo === 'j') return new TextDecoder().decode(bytes);
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return await new Response(stream).text();
}

export async function linkDe(dados) {
  const cod = await comprimir(JSON.stringify(dados));
  const url = new URL(location.href);
  url.hash = 'b=' + cod;
  return url.toString();
}

export async function lerDoLink() {
  const m = location.hash.match(/b=([\w-]+)/);
  if (!m) return null;
  try { return JSON.parse(await descomprimir(m[1])); } catch { return null; }
}
