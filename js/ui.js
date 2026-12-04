// DOM interface: drawer, object popover, notices.
// Every visible text goes through t(); option labels from the objects are keys,
// except chips with a literal "text" (numbers, ×2) or "titleText" (note names).

import { TYPES, FAMILIES } from './objects/index.js';
import { t } from './i18n/index.js';

const $ = (s) => document.querySelector(s);

// ---------- drawer ----------

export function buildDrawer({ onPick, onAdd }) {
  const drawer = $('#drawer');
  drawer.innerHTML = '';
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  for (const fam of FAMILIES) {
    const f = document.createElement('div');
    f.className = 'family';
    const name = document.createElement('span');
    name.className = 'family-label';
    name.textContent = t(fam.label);
    f.append(name);
    for (const type of fam.types) {
      const T = TYPES[type];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'piece';
      b.title = `${T.label}: ${T.hint}`;
      const cv = document.createElement('canvas');
      cv.width = 56 * dpr; cv.height = 44 * dpr;
      const caption = document.createElement('span');
      caption.textContent = T.label;
      b.append(cv, caption);
      f.append(b);
      drawThumbnail(cv, T, dpr);
      b.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        onPick(type, e);
      });
      b.addEventListener('click', (e) => {
        if (e.detail === 0) onAdd(type); // keyboard
      });
    }
    drawer.append(f);
  }
}

function drawThumbnail(cv, T, dpr) {
  const g = cv.getContext('2d');
  const o = new T({});
  const k = Math.min((56 - 4) / o.W, (44 - 4) / o.H);
  g.setTransform(dpr * k, 0, 0, dpr * k, dpr * (56 - o.W * k) / 2, dpr * (44 - o.H * k) / 2);
  o.draw(g, null);
}

// ---------- popover ----------

let current = null;

export function closePopover() {
  $('#popover').hidden = true;
  current = null;
}

export function openPopoverObject() { return current; }

// redraws the open popover, for example after the language changes
let rerender = null;
export function refreshPopover() { if (current && rerender) rerender(); }

export function openPopover(obj, cx, cy, { onChange, onRemove }) {
  const pop = $('#popover');
  current = obj;
  const T = obj.constructor;
  const render = () => {
    pop.innerHTML = '';
    const h = document.createElement('h2');
    h.textContent = T.label;
    const p = document.createElement('p');
    p.textContent = `${T.hint}. ${t(T.role === 'source' ? 'popover.sourceHelp' : 'popover.modulatorHelp')}`;
    pop.append(h, p);
    for (const group of obj.options()) {
      const gdiv = document.createElement('div');
      gdiv.className = 'group';
      const gl = document.createElement('div');
      gl.className = 'group-label';
      gl.textContent = t(group.label);
      const chips = document.createElement('div');
      chips.className = 'chips';
      for (const c of group.chips || []) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip';
        b.textContent = c.text ?? t(c.label);
        const title = c.titleText ?? (c.title ? t(c.title) : '');
        if (title) b.title = title;
        b.setAttribute('aria-pressed', String(group.current() === c.value));
        b.addEventListener('click', () => { group.set(c.value); onChange(); render(); });
        chips.append(b);
      }
      for (const a of group.actions || []) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip';
        b.textContent = a.text ?? t(a.label);
        b.addEventListener('click', () => { a.run(); onChange(); render(); });
        chips.append(b);
      }
      gdiv.append(gl, chips);
      pop.append(gdiv);
    }
    const end = document.createElement('div');
    end.className = 'group';
    const rem = document.createElement('button');
    rem.type = 'button';
    rem.className = 'chip danger';
    rem.textContent = t('popover.putAway');
    rem.addEventListener('click', () => { onRemove(obj); closePopover(); });
    const chips = document.createElement('div');
    chips.className = 'chips';
    chips.append(rem);
    end.append(chips);
    pop.append(end);
  };
  rerender = render;
  render();
  pop.hidden = false;
  const r = pop.getBoundingClientRect();
  const x = Math.min(window.innerWidth - r.width - 12, Math.max(12, cx + 14));
  const y = Math.min(window.innerHeight - r.height - 12, Math.max(12, cy - 20));
  pop.style.left = x + 'px';
  pop.style.top = y + 'px';
  pop.tabIndex = -1;
  pop.focus({ preventScroll: true });
}

// ---------- notice ----------

let noticeTimer = 0;
export function notify(txt, ms = 2200) {
  const a = $('#notice');
  a.textContent = txt;
  a.classList.add('visible');
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => a.classList.remove('visible'), ms);
}
