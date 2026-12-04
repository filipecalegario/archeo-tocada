// Interface languages. Each language is one module exporting a flat table of dotted keys;
// values are strings, or small functions for interpolation and plurals.
// To add a language, create its file next to these and register it in LANGUAGES.

import en from './en.js';
import ptBR from './pt-BR.js';

export const LANGUAGES = {
  en: { name: 'English', table: en },
  'pt-BR': { name: 'Português', table: ptBR },
};

const STORE_KEY = 'archeo-tocada:lang';
const FALLBACK = 'en';
const listeners = new Set();
let active = FALLBACK;

// text for a key in the active language, falling back to English, then to the key itself
export function t(key, ...args) {
  const v = LANGUAGES[active].table[key] ?? LANGUAGES[FALLBACK].table[key];
  if (v === undefined) return key;
  return typeof v === 'function' ? v(...args) : v;
}

export function language() { return active; }

export function onLanguageChange(f) { listeners.add(f); }

export function setLanguage(code, { remember = true } = {}) {
  if (!LANGUAGES[code]) return;
  active = code;
  document.documentElement.lang = code;
  if (remember) {
    try { localStorage.setItem(STORE_KEY, code); } catch { /* private mode */ }
  }
  applyToDocument();
  for (const f of listeners) f(code);
}

// the first of the browser's preferred languages that we have, matching on the primary subtag (pt -> pt-BR)
function fromBrowser() {
  const codes = Object.keys(LANGUAGES);
  for (const pref of navigator.languages || [navigator.language]) {
    if (!pref) continue;
    const exact = codes.find((c) => c.toLowerCase() === pref.toLowerCase());
    if (exact) return exact;
    const primary = pref.split('-')[0].toLowerCase();
    const near = codes.find((c) => c.split('-')[0].toLowerCase() === primary);
    if (near) return near;
  }
  return FALLBACK;
}

export function initialLanguage() {
  let stored = null;
  try { stored = localStorage.getItem(STORE_KEY); } catch { /* private mode */ }
  return stored && LANGUAGES[stored] ? stored : fromBrowser();
}

// fills static HTML: data-i18n (text), data-i18n-title (title), data-i18n-label (aria-label)
export function applyToDocument(root = document) {
  for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of root.querySelectorAll('[data-i18n-title]')) el.title = t(el.dataset.i18nTitle);
  for (const el of root.querySelectorAll('[data-i18n-label]')) el.setAttribute('aria-label', t(el.dataset.i18nLabel));
}
