// Interface em DOM: gaveta, popover de objeto, avisos.

import { TIPOS, FAMILIAS } from './objects/index.js';

const $ = (s) => document.querySelector(s);

// ---------- gaveta ----------

export function montarGaveta({ aoPegar, aoAdicionar }) {
  const gaveta = $('#gaveta');
  gaveta.innerHTML = '';
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  for (const fam of FAMILIAS) {
    const f = document.createElement('div');
    f.className = 'familia';
    const nome = document.createElement('span');
    nome.className = 'familia-nome';
    nome.textContent = fam.nome;
    f.append(nome);
    for (const tipo of fam.tipos) {
      const T = TIPOS[tipo];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'peca';
      b.title = `${T.nome}: ${T.dica}`;
      const cv = document.createElement('canvas');
      cv.width = 56 * dpr; cv.height = 44 * dpr;
      const rot = document.createElement('span');
      rot.textContent = T.nome;
      b.append(cv, rot);
      f.append(b);
      desenharMiniatura(cv, T, dpr);
      b.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        aoPegar(tipo, e);
      });
      b.addEventListener('click', (e) => {
        if (e.detail === 0) aoAdicionar(tipo); // teclado
      });
    }
    gaveta.append(f);
  }
}

function desenharMiniatura(cv, T, dpr) {
  const g = cv.getContext('2d');
  const o = new T({});
  const esc = Math.min((56 - 4) / o.W, (44 - 4) / o.H);
  g.setTransform(dpr * esc, 0, 0, dpr * esc, dpr * (56 - o.W * esc) / 2, dpr * (44 - o.H * esc) / 2);
  o.desenhar(g, null);
}

// ---------- popover ----------

let popAtual = null;

export function fecharPopover() {
  const pop = $('#popover');
  pop.hidden = true;
  popAtual = null;
}

export function popoverAberto() { return popAtual; }

export function abrirPopover(obj, cx, cy, { aoMudar, aoRemover }) {
  const pop = $('#popover');
  popAtual = obj;
  const T = obj.constructor;
  const render = () => {
    pop.innerHTML = '';
    const h = document.createElement('h2');
    h.textContent = T.nome;
    const p = document.createElement('p');
    p.textContent = T.dica + (T.papel === 'fonte'
      ? '. Encoste moduladores: em cima mudam o volume, embaixo a altura, à esquerda o espaço, à direita o brilho.'
      : '. Encoste numa fonte: o lado onde ela encosta decide o efeito.');
    pop.append(h, p);
    for (const grupo of obj.opcoes()) {
      const gdiv = document.createElement('div');
      gdiv.className = 'grupo';
      const gn = document.createElement('div');
      gn.className = 'grupo-nome';
      gn.textContent = grupo.nome;
      const chips = document.createElement('div');
      chips.className = 'chips';
      if (grupo.chips) {
        for (const c of grupo.chips) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'chip';
          b.textContent = c.rotulo;
          if (c.titulo) b.title = c.titulo;
          b.setAttribute('aria-pressed', String(grupo.atual() === c.valor));
          b.addEventListener('click', () => { grupo.mudar(c.valor); aoMudar(); render(); });
          chips.append(b);
        }
      }
      if (grupo.acoes) {
        for (const a of grupo.acoes) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'chip';
          b.textContent = a.rotulo;
          b.addEventListener('click', () => { a.fazer(); aoMudar(); render(); });
          chips.append(b);
        }
      }
      gdiv.append(gn, chips);
      pop.append(gdiv);
    }
    const fim = document.createElement('div');
    fim.className = 'grupo';
    const rem = document.createElement('button');
    rem.type = 'button';
    rem.className = 'chip perigo';
    rem.textContent = 'guardar na gaveta';
    rem.addEventListener('click', () => { aoRemover(obj); fecharPopover(); });
    const chips = document.createElement('div');
    chips.className = 'chips';
    chips.append(rem);
    fim.append(chips);
    pop.append(fim);
  };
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

// ---------- aviso ----------

let tAviso = 0;
export function avisar(txt, ms = 2200) {
  const a = $('#aviso');
  a.textContent = txt;
  a.classList.add('visivel');
  clearTimeout(tAviso);
  tAviso = setTimeout(() => a.classList.remove('visivel'), ms);
}
