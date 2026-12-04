// Tocada: a bancada. Junta motor de áudio, objetos, entrada multitoque, cenas, laço e desenho.

import { motor } from './audio.js';
import { musica, NOMES, ESCALAS, mudarAndamento, batidaEm } from './music.js';
import { Bancada, LADOS } from './bancada.js';
import { C, COLS, ROWS } from './objects/base.js';
import { TIPOS, criar } from './objects/index.js';
import { Nota } from './objects/fontes.js';
import { Laco } from './laco.js';
import { COR, CUBOS, retArred, anotacao, setaMao, limitar, FONTE } from './draw.js';
import { montarGaveta, abrirPopover, fecharPopover, popoverAberto, avisar } from './ui.js';
import { salvarLocal, lerLocal, linkDe, lerDoLink } from './storage.js';

const $ = (s) => document.querySelector(s);
const tela = $('#tela');
const g = tela.getContext('2d');
const gaveta = $('#gaveta');
const logo = $('#logo');

const bancada = new Bancada();
const laco = new Laco();
let ondas = [];
let ajuda = false;
let cenas = [null, null, null, null];
let cenaAtual = -1;
let mudou = false;
let ultimoSalvo = 0;
const agora = () => performance.now() / 1000;
if (new URLSearchParams(location.search).has('depurar')) window.tocada = { motor, bancada, laco, musica };

const env = {
  get ligado() { return motor.pronto; },
  get agora() { return agora(); },
  tocar(obj, midi, op) {
    if (!motor.pronto) return null;
    if (!obj.canal) {
      obj.canal = motor.criarCanal();
      obj.canal.ajustar(bancada.parametros(obj));
    }
    return motor.tocar(obj.canal, obj.timbre, midi, op);
  },
  onda(x, y, f = 0.6) {
    if (ondas.length < 40) ondas.push({ x, y, f, t: 0 });
  },
};

// ---------- patch inicial ----------

const INICIAL = {
  v: 1,
  musica: { tonica: 9, modo: 'menor pentatônica', bpm: 92 },
  objs: [
    { tipo: 'esteira', gx: 1, gy: 1, timbre: 'pele', tocando: false, pecas: [{ s: 0, r: 7 }, { s: 3, r: 5 }, { s: 6, r: 7 }, { s: 8, r: 4 }, { s: 10, r: 6 }, { s: 11, r: 7 }, { s: 14, r: 2 }] },
    { tipo: 'slider', gx: 5, gy: 1, v: 0.62 },
    { tipo: 'colisao', gx: 1, gy: 5, timbre: 'sino' },
    { tipo: 'roleta', gx: 4, gy: 5, ang: 4.7 },
    { tipo: 'nota', gx: 7, gy: 3, grau: 0 },
    { tipo: 'nota', gx: 8, gy: 3, grau: 1 },
    { tipo: 'nota', gx: 9, gy: 3, grau: 2 },
    { tipo: 'nota', gx: 10, gy: 3, grau: 3 },
    { tipo: 'nota', gx: 11, gy: 3, grau: 4 },
    { tipo: 'termico', gx: 7, gy: 4 },
    { tipo: 'mola', gx: 9, gy: 4 },
    { tipo: 'gosma', gx: 11, gy: 5 },
    { tipo: 'corda', gx: 12, gy: 6 },
  ],
  cenas: [null, null, null, null],
};

function serializar() {
  return {
    v: 1,
    musica: { ...musica },
    objs: bancada.objetos.filter((o) => !o.flutuando || bancada.objetos.includes(o)).map((o) => o.serializar()),
    cenas,
  };
}

function carregar(dados) {
  for (const o of bancada.objetos) o.soltar();
  bancada.objetos = [];
  laco.limpar(despachar);
  Object.assign(musica, dados.musica || {});
  mudarAndamento(musica.bpm);
  for (const d of dados.objs || []) {
    const o = criar(d);
    if (o && bancada.cabe(o, o.gx, o.gy)) bancada.objetos.push(o);
  }
  cenas = Array.isArray(dados.cenas) && dados.cenas.length === 4 ? dados.cenas : [null, null, null, null];
  cenaAtual = -1;
  bancada.ligar();
  sincronizarBarra();
}

function marcar() { mudou = true; }

// ---------- palco e coordenadas ----------

let escala = 1, ox = 0, oy = 0, dpr = 1, larg = 0, alt = 0;

function redimensionar() {
  const r = tela.getBoundingClientRect();
  dpr = Math.min(2.5, window.devicePixelRatio || 1);
  larg = r.width; alt = r.height;
  tela.width = Math.round(r.width * dpr);
  tela.height = Math.round(r.height * dpr);
  const W = COLS * C + 36, H = ROWS * C + 36;
  escala = Math.min(r.width / W, r.height / H);
  ox = (r.width - COLS * C * escala) / 2;
  oy = (r.height - ROWS * C * escala) / 2;
}
new ResizeObserver(redimensionar).observe(tela);

function paraPalco(e) {
  const r = tela.getBoundingClientRect();
  return [(e.clientX - r.left - ox) / escala, (e.clientY - r.top - oy) / escala];
}

// ---------- entrada ----------

const ponteiros = new Map();
let ultimaAlca = { obj: null, t: 0 };

function acordar() {
  if (!motor.pronto) {
    motor.iniciar();
    avisar('a bancada acordou');
  } else motor.iniciar();
}

function enviar(tipo, obj, p, px, py) {
  const lx = px - obj.x, ly = py - obj.y;
  obj[tipo](p, lx, ly, env);
  laco.registrar(tipo, obj, lx, ly, p.id, agora());
  marcar();
}

function despachar(e) {
  const obj = bancada.buscar(e.id);
  const pid = 'g' + e.pid;
  if (!obj || obj.flutuando) return;
  obj[e.tipo]({ id: pid, fantasma: true }, e.lx, e.ly, env);
  laco.fantasmas.set(pid, { id: e.id, lx: e.lx, ly: e.ly, vivo: e.tipo !== 'cima', t: agora() });
}

function alcaEm(px, py) {
  for (let i = bancada.objetos.length - 1; i >= 0; i--) {
    const o = bancada.objetos[i];
    if (!o.flutuando && o.naAlca(px, py)) return o;
  }
  return null;
}

function sobreGaveta(e) {
  return e.clientY > gaveta.getBoundingClientRect().top;
}

tela.addEventListener('contextmenu', (e) => e.preventDefault());

tela.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  acordar();
  if (popoverAberto()) { fecharPopover(); return; }
  const [px, py] = paraPalco(e);
  const alca = alcaEm(px, py);
  const obj = alca || bancada.noPonto(px, py);
  if (e.button === 2) {
    if (obj) abrirPopover(obj, e.clientX, e.clientY, opcoesPopover);
    return;
  }
  try { tela.setPointerCapture(e.pointerId); } catch { /* ok */ }
  if (alca) {
    const t = agora();
    if (ultimaAlca.obj === alca && t - ultimaAlca.t < 0.38) {
      ultimaAlca = { obj: null, t: 0 };
      abrirPopover(alca, e.clientX, e.clientY, opcoesPopover);
      return;
    }
    ultimaAlca = { obj: alca, t };
    iniciarCarga(alca, e, px - alca.x, py - alca.y, false);
    return;
  }
  if (obj) {
    const p = { id: e.pointerId, pressao: e.pointerType === 'pen' ? e.pressure : null };
    ponteiros.set(e.pointerId, { modo: 'obj', obj, p });
    enviar('baixo', obj, p, px, py);
  }
});

function iniciarCarga(obj, e, dx, dy, novo) {
  const ent = { modo: 'carga', obj, dx, dy, novo, x0: e.clientX, y0: e.clientY, moveu: false, gx0: obj.gx, gy0: obj.gy, toque: null };
  ponteiros.set(e.pointerId, ent);
  if (!novo) {
    // segurar a alça sem mexer abre as opções
    ent.toque = setTimeout(() => {
      if (!ent.moveu) {
        ponteiros.delete(e.pointerId);
        abrirPopover(obj, e.clientX, e.clientY, opcoesPopover);
      }
    }, 520);
  }
}

window.addEventListener('pointermove', (e) => {
  const ent = ponteiros.get(e.pointerId);
  if (!ent) return;
  const [px, py] = paraPalco(e);
  if (ent.modo === 'carga') {
    if (!ent.moveu && Math.hypot(e.clientX - ent.x0, e.clientY - ent.y0) > 5) {
      ent.moveu = true;
      clearTimeout(ent.toque);
      ent.obj.soltar();
      ent.obj.flutuando = { x: ent.obj.x, y: ent.obj.y };
      bancada.ligar();
    }
    if (ent.moveu) {
      ent.obj.flutuando = { x: px - ent.dx, y: py - ent.dy };
      gaveta.dataset.recebendo = String(sobreGaveta(e));
    }
    return;
  }
  const obj = ent.obj;
  // deslizar de uma nota para a vizinha (touchesMoved do PlayScene original)
  if (obj instanceof Nota && !obj.contem(px, py)) {
    const alvo = bancada.noPonto(px, py);
    if (alvo instanceof Nota) {
      enviar('cima', obj, ent.p, px, py);
      ent.obj = alvo;
      enviar('baixo', alvo, ent.p, px, py);
    }
    return;
  }
  enviar('mover', obj, ent.p, px, py);
});

function terminar(e) {
  const ent = ponteiros.get(e.pointerId);
  if (!ent) return;
  ponteiros.delete(e.pointerId);
  const [px, py] = paraPalco(e);
  if (ent.modo === 'carga') {
    clearTimeout(ent.toque);
    gaveta.dataset.recebendo = 'false';
    soltarCarga(ent, e);
    return;
  }
  enviar('cima', ent.obj, ent.p, px, py);
}
window.addEventListener('pointerup', terminar);
window.addEventListener('pointercancel', terminar);

function soltarCarga(ent, e) {
  const obj = ent.obj;
  if (!ent.moveu) {
    if (ent.novo) adicionarPerto(obj.constructor.tipo);
    return;
  }
  const naBancada = bancada.objetos.includes(obj);
  if (sobreGaveta(e)) {
    obj.flutuando = null;
    if (naBancada) bancada.remover(obj);
    avisar(`${obj.constructor.nome} voltou para a gaveta`);
    marcar();
    return;
  }
  const gx = Math.round(obj.flutuando.x / C), gy = Math.round(obj.flutuando.y / C);
  obj.flutuando = null;
  if (bancada.cabe(obj, gx, gy)) {
    obj.gx = gx; obj.gy = gy;
  } else if (ent.novo) {
    const v = bancada.vagaPerto(obj, gx, gy);
    if (!v) { avisar('não há espaço na bancada'); return; }
    obj.gx = v.gx; obj.gy = v.gy;
  } else {
    obj.gx = ent.gx0; obj.gy = ent.gy0;
  }
  if (!naBancada) bancada.adicionar(obj); else bancada.ligar();
  if (ent.novo) acordar();
  marcar();
}

function pegarDaGaveta(tipo, e) {
  const obj = new TIPOS[tipo]({});
  iniciarCarga(obj, e, obj.W / 2, obj.H / 2, true);
}

function adicionarPerto(tipo) {
  const obj = new TIPOS[tipo]({});
  const v = bancada.vagaPerto(obj, Math.floor((COLS - obj.w) / 2), Math.floor((ROWS - obj.h) / 2));
  if (!v) { avisar('não há espaço na bancada'); return; }
  obj.gx = v.gx; obj.gy = v.gy;
  bancada.adicionar(obj);
  acordar();
  avisar(`${obj.constructor.nome} na bancada`);
  marcar();
}

const opcoesPopover = {
  aoMudar: marcar,
  aoRemover: (obj) => { bancada.remover(obj); marcar(); },
};

// ---------- barra superior ----------

const selTom = $('#tom'), selModo = $('#modo'), inBpm = $('#bpm');
NOMES.forEach((n, i) => selTom.add(new Option(n, String(i))));
Object.keys(ESCALAS).forEach((m) => selModo.add(new Option(m, m)));

function sincronizarBarra() {
  selTom.value = String(musica.tonica);
  selModo.value = musica.modo;
  inBpm.value = String(musica.bpm);
  desenharCenas();
}

selTom.addEventListener('change', () => { musica.tonica = Number(selTom.value); marcar(); });
selModo.addEventListener('change', () => { musica.modo = selModo.value; marcar(); });
inBpm.addEventListener('change', () => {
  mudarAndamento(limitar(Math.round(Number(inBpm.value) || 96), 40, 220));
  inBpm.value = String(musica.bpm);
  marcar();
});

// laço
const btLaco = $('#laco'), txLaco = $('#laco-texto');
function alternarLaco() {
  acordar();
  const t = agora();
  if (laco.estado === 'vazio') laco.armar();
  else if (laco.estado === 'armado' || laco.estado === 'gravando') laco.fechar(t);
  else laco.limpar(despachar);
  atualizarLaco();
}
function atualizarLaco() {
  const e = laco.estado;
  btLaco.dataset.estado = e === 'tocando' ? 'tocando' : e;
  txLaco.textContent = e === 'vazio' ? 'laço'
    : e === 'armado' ? 'toque algo'
      : e === 'gravando' ? 'fechar laço'
        : `laço de ${laco.compassos} ${laco.compassos === 1 ? 'compasso' : 'compassos'}`;
  btLaco.title = e === 'tocando' ? 'Clique para apagar o laço' : 'Grava seus gestos na bancada e repete em laço';
}
btLaco.addEventListener('click', alternarLaco);

// gravar
const btGravar = $('#gravar'), txGravar = $('#gravar-texto');
let gravando = false, inicioGravacao = 0;
btGravar.addEventListener('click', async () => {
  acordar();
  if (!gravando) {
    if (!motor.iniciarGravacao()) { avisar('este navegador não grava áudio'); return; }
    gravando = true;
    inicioGravacao = agora();
    btGravar.dataset.estado = 'gravando';
  } else {
    gravando = false;
    btGravar.dataset.estado = '';
    txGravar.textContent = 'gravar';
    const blob = await motor.pararGravacao();
    if (!blob) return;
    const ext = blob.type.includes('mp4') ? 'm4a' : blob.type.includes('ogg') ? 'ogg' : 'webm';
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `tocada-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.${ext}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    avisar('gravação baixada');
  }
});

// link
$('#link').addEventListener('click', async () => {
  const url = await linkDe(serializar());
  try {
    await navigator.clipboard.writeText(url);
    avisar('link copiado: quem abrir recebe esta bancada');
  } catch {
    history.replaceState(null, '', url);
    avisar('link pronto na barra de endereço');
  }
});

// ajuda
const btAjuda = $('#ajuda');
function alternarAjuda(v = !ajuda) {
  ajuda = v;
  btAjuda.setAttribute('aria-pressed', String(ajuda));
}
btAjuda.addEventListener('click', () => alternarAjuda());

// cenas: os quatro cubos do logo são os quatro slots do SavedStateManager original
const cxCenas = $('#cenas');
const botoesCena = [];
for (let i = 0; i < 4; i++) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'cena';
  b.style.setProperty('--cor', CUBOS[i]);
  let segurou = null, longo = false;
  b.addEventListener('pointerdown', () => {
    longo = false;
    segurou = setTimeout(() => { longo = true; guardarCena(i); }, 550);
  });
  b.addEventListener('pointerup', () => clearTimeout(segurou));
  b.addEventListener('pointerleave', () => clearTimeout(segurou));
  b.addEventListener('click', (e) => {
    if (longo) return;
    if (e.shiftKey || !cenas[i]) guardarCena(i);
    else lembrarCena(i);
  });
  b.addEventListener('contextmenu', (e) => e.preventDefault());
  cxCenas.append(b);
  botoesCena.push(b);
}

function desenharCenas() {
  botoesCena.forEach((b, i) => {
    b.dataset.cheia = String(!!cenas[i]);
    b.dataset.atual = String(cenaAtual === i);
    b.setAttribute('aria-label', cenas[i] ? `Cena ${i + 1}: clique para voltar, segure para regravar` : `Cena ${i + 1} vazia: clique para guardar`);
    b.title = b.getAttribute('aria-label');
  });
}

function guardarCena(i) {
  const c = {};
  for (const o of bancada.objetos) {
    const e = o.estado();
    if (e) c[o.id] = e;
  }
  cenas[i] = c;
  cenaAtual = i;
  desenharCenas();
  avisar(`cena ${i + 1} guardada`);
  marcar();
}

function lembrarCena(i) {
  const c = cenas[i];
  if (!c) return;
  for (const o of bancada.objetos) if (c[o.id]) o.restaurar(c[o.id]);
  cenaAtual = i;
  desenharCenas();
  avisar(`cena ${i + 1}`, 1000);
}

// teclado
window.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
  if (e.key === 'Escape') { fecharPopover(); alternarAjuda(false); return; }
  if (e.key === '?' || e.key === '/') { alternarAjuda(); return; }
  if (e.key === 'l' || e.key === 'L') { alternarLaco(); return; }
  if (e.code === 'Space') {
    e.preventDefault();
    acordar();
    const esteiras = bancada.objetos.filter((o) => o.constructor.tipo === 'esteira');
    const algum = esteiras.some((o) => o.tocando || o.espera);
    for (const o of esteiras) o.alternar(!algum);
    marcar();
    return;
  }
  const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code);
  if (n >= 0) {
    if (e.shiftKey) guardarCena(n); else lembrarCena(n);
  }
});

document.addEventListener('pointerdown', (e) => {
  const pop = $('#popover');
  if (!pop.hidden && !pop.contains(e.target) && e.target !== tela) fecharPopover();
});

// ---------- desenho ----------

function desenhar(dt, t) {
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = COR.nevoa;
  g.fillRect(0, 0, larg, alt);
  g.translate(ox, oy);
  g.scale(escala, escala);

  bancada.desenharFundo(g);

  // pegada do objeto carregado
  for (const ent of ponteiros.values()) {
    if (ent.modo === 'carga' && ent.obj.flutuando) {
      const gx = Math.round(ent.obj.flutuando.x / C), gy = Math.round(ent.obj.flutuando.y / C);
      bancada.desenharPegada(g, ent.obj, gx, gy, bancada.cabe(ent.obj, gx, gy));
    }
  }

  // ondas sonoras na bancada
  g.lineWidth = 1.5;
  for (const o of ondas) {
    o.t += dt;
    const k = o.t / 1.1;
    g.strokeStyle = `rgba(61,59,60,${(1 - k) * 0.22 * (0.4 + o.f)})`;
    g.beginPath();
    g.arc(o.x, o.y, 18 + o.t * 150, 0, Math.PI * 2);
    g.stroke();
  }
  ondas = ondas.filter((o) => o.t < 1.1);

  const fixos = bancada.objetos.filter((o) => !o.flutuando).sort((a, b) => (a.gy - b.gy) || (a.gx - b.gx));
  for (const o of fixos) {
    g.save();
    g.translate(o.x, o.y);
    o.desenhar(g, env);
    o.desenharAlca(g);
    g.restore();
  }

  bancada.desenharSoldas(g, dt);

  // dedos-fantasma do laço
  for (const [pid, f] of laco.fantasmas) {
    const obj = bancada.buscar(f.id);
    if (!obj) continue;
    const idade = t - f.t;
    if (!f.vivo && idade > 0.4) { laco.fantasmas.delete(pid); continue; }
    const a = f.vivo ? 0.9 : 0.9 * (1 - idade / 0.4);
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

  // objetos sendo carregados
  for (const ent of ponteiros.values()) {
    if (ent.modo === 'carga' && ent.obj.flutuando) {
      const o = ent.obj;
      g.save();
      g.translate(o.x, o.y);
      g.globalAlpha = 0.96;
      o.desenhar(g, env);
      o.desenharAlca(g);
      g.restore();
    }
  }

  // progresso do laço: varre o próprio botão
  if (laco.estado === 'tocando') btLaco.style.setProperty('--fase', laco.fase(t).toFixed(3));
  else if (laco.estado === 'gravando') { const b = batidaEm(t); btLaco.style.setProperty('--fase', (b - Math.floor(b)).toFixed(3)); }

  if (ajuda) desenharAjuda();
  if (!bancada.objetos.length) {
    anotacao(g, 'a bancada está vazia: arraste objetos da gaveta', COLS * C / 2, ROWS * C / 2 - 20, { tam: 22, alinh: 'center' });
    setaMao(g, COLS * C / 2, ROWS * C / 2 + 4, COLS * C / 2 - 30, ROWS * C + 10, { semente: 3 });
  }
  if (!motor.pronto) desenharConvite();
}

function desenharConvite() {
  g.fillStyle = 'rgba(228,230,231,0.72)';
  g.fillRect(-C, -C, (COLS + 2) * C, (ROWS + 2) * C);
  const cx = COLS * C / 2, cy = ROWS * C / 2;
  g.fillStyle = COR.grafite;
  retArred(g, cx - 220 + 8, cy - 46 + 8, 440, 92, 10);
  g.fill();
  g.fillStyle = COR.nevoaClara;
  retArred(g, cx - 220, cy - 46, 440, 92, 10);
  g.fill();
  anotacao(g, 'toque em qualquer lugar para acordar a bancada', cx, cy - 10, { tam: 20, alinh: 'center' });
  g.font = `400 14px ${FONTE}`;
  g.fillStyle = COR.grafite;
  g.textAlign = 'center';
  g.fillText('use fones ou caixas de som; o volume começa moderado', cx, cy + 20);
}

function quebrar(txt, larg) {
  const linhas = [];
  let atual = '';
  for (const pal of txt.split(' ')) {
    const tenta = atual ? atual + ' ' + pal : pal;
    if (atual && g.measureText(tenta).width > larg) { linhas.push(atual); atual = pal; }
    else atual = tenta;
  }
  if (atual) linhas.push(atual);
  return linhas;
}

const cruza = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

function desenharAjuda() {
  g.save();
  g.font = `oblique 500 13px ${FONTE}`;
  const ocupados = bancada.objetos.filter((o) => !o.flutuando).map((o) => ({ x: o.x, y: o.y, w: o.W, h: o.H }));
  const palco = { x: -C * 0.4, y: -C * 0.4, w: COLS * C + C * 0.8, h: ROWS * C + C * 0.8 };
  const dentro = (r) => r.x >= palco.x && r.y >= palco.y && r.x + r.w <= palco.x + palco.w && r.y + r.h <= palco.y + palco.h;
  const vistos = new Set();
  // uma anotação por tipo de objeto, no primeiro lugar livre em volta dele
  for (const o of bancada.objetos) {
    const T = o.constructor;
    if (o.flutuando || vistos.has(T.tipo)) continue;
    vistos.add(T.tipo);
    const larg = Math.max(150, Math.min(230, o.W));
    const linhas = quebrar(T.dica, larg);
    const w = Math.max(...linhas.map((l) => g.measureText(l).width)) + 14;
    const h = linhas.length * 17 + 8;
    const cands = [
      { x: o.x, y: o.y - h - 6 },
      { x: o.x, y: o.y + o.H + 4 },
      { x: o.x + o.W + 6, y: o.y + 4 },
      { x: o.x - w - 6, y: o.y + 4 },
      { x: o.x + o.W - w, y: o.y - h - 6 },
      { x: o.x + o.W - w, y: o.y + o.H + 4 },
    ].map((c) => ({ ...c, w, h }));
    const r = cands.find((c) => dentro(c) && !ocupados.some((q) => cruza(c, q))) || cands[0];
    ocupados.push(r);
    g.fillStyle = 'rgba(242,243,243,0.94)';
    retArred(g, r.x, r.y, r.w, r.h, 6);
    g.fill();
    g.strokeStyle = 'rgba(61,59,60,0.35)';
    g.lineWidth = 1;
    g.stroke();
    linhas.forEach((l, i) => anotacao(g, l, r.x + 7, r.y + 4 + 8.5 + i * 17, { tam: 13 }));
  }
  // diagrama das soldas, no primeiro vão livre da bancada
  const dw = 230, dh = 160;
  let lugar = null;
  for (let gy = ROWS - 2; gy >= 0 && !lugar; gy--) {
    for (let gx = COLS - 3; gx >= 0 && !lugar; gx--) {
      const c = { x: gx * C + (C * 3 - dw) / 2, y: gy * C + (C * 2 - dh) / 2, w: dw, h: dh };
      if (!ocupados.some((q) => cruza(c, q))) lugar = c;
    }
  }
  if (lugar) {
    const bx = lugar.x + dw / 2 - 40, by = lugar.y + 58;
    g.fillStyle = COR.nevoaClara;
    retArred(g, lugar.x, lugar.y, dw, dh, 10);
    g.fill();
    g.strokeStyle = COR.grafite;
    g.lineWidth = 1.5;
    g.stroke();
    g.fillStyle = COR.ambar;
    retArred(g, bx + 20, by + 8, 40, 40, 5);
    g.fill();
    anotacao(g, 'fonte', bx + 40, by + 28, { tam: 12, alinh: 'center' });
    anotacao(g, LADOS.cima.rotulo, bx + 40, by - 6, { tam: 13, alinh: 'center' });
    anotacao(g, LADOS.baixo.rotulo, bx + 40, by + 62, { tam: 13, alinh: 'center' });
    anotacao(g, LADOS.esq.rotulo, bx + 12, by + 28, { tam: 13, alinh: 'right' });
    anotacao(g, LADOS.dir.rotulo, bx + 68, by + 28, { tam: 13, alinh: 'left' });
    anotacao(g, 'o lado onde o modulador encosta', bx + 40, lugar.y + 18, { tam: 12, alinh: 'center' });
    anotacao(g, 'cubo no canto: arraste para mover', bx + 40, lugar.y + dh - 16, { tam: 12, alinh: 'center' });
  }
  g.restore();
}

// extrusão do logo que respira com o som
let profLogo = -1, nivelSuave = 0;
function atualizarLogo() {
  const n = motor.pronto ? motor.nivel() : 0;
  nivelSuave = nivelSuave * 0.85 + n * 0.15;
  const prof = Math.round(4 + limitar(nivelSuave * 40, 0, 9));
  if (prof === profLogo) return;
  profLogo = prof;
  const camadas = [];
  for (let i = 1; i <= prof; i++) camadas.push(`${i}px ${i}px 0 ${COR.grafite}`);
  logo.style.textShadow = camadas.join(', ');
}

// ---------- laço principal ----------

let tAnt = agora();
function quadro() {
  const t = agora();
  const dt = Math.min(0.05, Math.max(0, t - tAnt));
  tAnt = t;
  laco.atualizar(t, despachar);
  for (const o of bancada.objetos) {
    o.atualizar(dt, env);
    o.levantado += ((o.flutuando ? 1 : 0) - o.levantado) * Math.min(1, dt * 14);
  }
  for (const ent of ponteiros.values()) {
    if (ent.modo === 'carga' && !bancada.objetos.includes(ent.obj)) {
      ent.obj.levantado += ((ent.obj.flutuando ? 1 : 0) - ent.obj.levantado) * Math.min(1, dt * 14);
    }
  }
  if (motor.pronto) {
    for (const o of bancada.objetos) {
      if (o.canal && !o.flutuando) o.canal.ajustar(bancada.parametros(o));
    }
  }
  if (gravando) txGravar.textContent = `parar ${Math.floor(t - inicioGravacao)}s`;
  if (laco.estado !== btLaco.dataset.estadoVisto) { btLaco.dataset.estadoVisto = laco.estado; atualizarLaco(); }
  desenhar(dt, t);
  atualizarLogo();
  if (mudou && t - ultimoSalvo > 1.2) {
    salvarLocal(serializar());
    mudou = false;
    ultimoSalvo = t;
  }
  requestAnimationFrame(quadro);
}

// ---------- início ----------

async function iniciar() {
  const doLink = await lerDoLink();
  const dados = doLink || lerLocal() || INICIAL;
  carregar(dados);
  if (doLink) {
    history.replaceState(null, '', location.pathname + location.search);
    salvarLocal(serializar());
  }
  montarGaveta({ aoPegar: pegarDaGaveta, aoAdicionar: adicionarPerto });
  redimensionar();
  atualizarLaco();
  requestAnimationFrame(quadro);
  document.fonts?.ready.then(() => montarGaveta({ aoPegar: pegarDaGaveta, aoAdicionar: adicionarPerto }));
}

iniciar();
