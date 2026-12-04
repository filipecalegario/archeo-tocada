// Fontes: objetos que produzem notas.

import { Objeto } from './base.js';
import { COR, CUBOS, retArred, texto, misturar, limitar, FONTE_TITULO, bloco } from '../draw.js';
import { midiDoGrau, nomeDoMidi, trastes, musica, batidaEm, COMPASSO } from '../music.js';
import { TIMBRES, TIMBRE_DESCRICAO } from '../audio.js';

function opcaoTimbre(obj, lista = Object.keys(TIMBRES)) {
  return {
    nome: 'timbre',
    chips: lista.map((t) => ({ rotulo: t, valor: t, titulo: TIMBRE_DESCRICAO[t] })),
    atual: () => obj.timbre,
    mudar: (v) => { obj.timbre = v; },
  };
}

const sustenta = (timbre) => timbre === 'sopro';

// ------------------------------------------------------------------
// Nota: o botão do original (ButtonSoundObject.swift). Um grau da escala.
// Novidade: a força depende de onde você bate (o centro soa mais forte),
// e o dedo pode deslizar de uma nota para a vizinha, como no touchesMoved original.

export class Nota extends Objeto {
  static tipo = 'nota';
  static papel = 'fonte';
  static nome = 'nota';
  static dica = 'segure para soar, deslize para as vizinhas';

  constructor(d = {}) {
    super(d);
    this.grau = d.grau ?? 0;
    this.oitava = d.oitava ?? 0;
    this.timbre = d.timbre ?? 'tocada';
    this.dedos = new Map();
    this.brilho = 0;
  }

  midi() { return midiDoGrau(this.grau, this.oitava); }

  baixo(p, lx, ly, env) {
    const cx = this.fx + this.fw / 2, cy = this.fy + this.fh / 2;
    const dist = Math.hypot(lx - cx, ly - cy) / (this.fw / 2);
    const vel = p.pressao && p.pressao !== 0.5 ? p.pressao : limitar(1 - dist * 0.55, 0.3, 1);
    const voz = env.tocar(this, this.midi(), { vel });
    this.dedos.set(p.id, voz);
    this.brilho = 1;
    env.onda(this.x + cx, this.y + cy, vel);
  }

  cima(p) {
    const voz = this.dedos.get(p.id);
    if (voz) voz.parar();
    this.dedos.delete(p.id);
  }

  atualizar(dt) {
    const alvo = this.dedos.size ? 1 : 0;
    this.aperto += (alvo - this.aperto) * Math.min(1, dt * 30);
    if (!this.dedos.size) this.brilho = Math.max(0, this.brilho - dt * 2.2);
  }

  desenhar(g) {
    const face = misturar(COR.ambar, COR.ambarClaro, this.brilho * 0.9);
    const o = this.desenharCorpo(g, face, this.aperto * 0.85);
    const cx = this.fx + this.fw / 2 + o, cy = this.fy + this.fh / 2 + o;
    texto(g, String(this.grau + 1), cx, cy - 3, { tam: 40, peso: 900, fonte: FONTE_TITULO, cor: COR.grafite });
    texto(g, nomeDoMidi(this.midi()) + (this.oitava > 0 ? '+' : this.oitava < 0 ? '−' : ''), cx, cy + 22, { tam: 12, peso: 600, cor: COR.grafite });
    // marca do timbre: um cubinho no canto
    const ix = ['tocada', 'sino', 'corda', 'sopro', 'pele'].indexOf(this.timbre);
    g.fillStyle = COR.grafite;
    for (let i = 0; i <= ix; i++) g.fillRect(this.fx + this.fw - 9 + o - i * 6, this.fy + this.fh - 9 + o, 3.5, 3.5);
  }

  dados() { return { grau: this.grau, oitava: this.oitava, timbre: this.timbre }; }

  opcoes() {
    return [
      {
        nome: 'grau da escala',
        chips: Array.from({ length: 8 }, (_, i) => ({ rotulo: String(i + 1), valor: i, titulo: nomeDoMidi(midiDoGrau(i)) })),
        atual: () => this.grau,
        mudar: (v) => { this.grau = v; },
      },
      {
        nome: 'oitava',
        chips: [{ rotulo: 'grave', valor: -1 }, { rotulo: 'média', valor: 0 }, { rotulo: 'aguda', valor: 1 }],
        atual: () => this.oitava,
        mudar: (v) => { this.oitava = v; },
      },
      opcaoTimbre(this),
    ];
  }

  soltar() {
    for (const v of this.dedos.values()) v?.parar(0.05);
    this.dedos.clear();
    super.soltar();
  }
}

// ------------------------------------------------------------------
// Esteira: o sequenciador dos esboços (ideias_v1.pdf, páginas 2 a 4).
// Peças triangulares passam pelo gatilho e tocam. A esteira tem massa:
// arraste-a com o dedo para arranhar o tempo e solte para lançá-la.

const PASSOS = 16;
const LINHAS = 8;

export class Esteira extends Objeto {
  static tipo = 'esteira';
  static w = 4;
  static h = 2;
  static papel = 'fonte';
  static nome = 'esteira';
  static dica = 'o botão liga no próximo tempo; toque na fita para pôr ou tirar peças, arraste para arranhar';

  constructor(d = {}) {
    super(d);
    this.pecas = (d.pecas || []).map((p) => ({ s: p.s, r: p.r, flash: 0 }));
    this.tocando = d.tocando ?? false;
    this.espera = false; // pediu para tocar e aguarda o próximo tempo
    this.bAnt = null;
    this.pulso = 0;
    this.botaoAperto = 0;
    this.dir = d.dir ?? 1;
    this.mult = d.mult ?? 1;
    this.timbre = d.timbre ?? 'pele';
    this.pos = -0.02;
    this.posAnt = this.pos;
    this.empurrao = 0;
    this.arrasto = null;
    this.gatilhoFlash = 0;
  }

  get bx() { return this.fx + 12; }
  get by() { return this.fy + 12; }
  get bw() { return this.fw - 48; }
  get bh() { return this.fh - 24; }
  get passoW() { return this.bw / PASSOS; }
  get linhaH() { return this.bh / LINHAS; }
  get tx() { return this.bx + this.bw / 2; }
  // botão de tocar, na faixa à direita da fita
  get botX() { return this.fx + this.fw - 18; }
  get botY() { return this.by + this.bh - 11; }
  noBotao(lx, ly) { return Math.hypot(lx - this.botX, ly - this.botY) < 16; }

  alternar(ligar = !(this.tocando || this.espera)) {
    if (ligar) { if (!this.tocando) this.espera = true; }
    else { this.tocando = false; this.espera = false; }
  }

  // onde a fita deveria estar no relógio da bancada: o passo 0 cai sempre no tempo forte do compasso
  posNoRelogio(b) {
    const giro = (b * (PASSOS / COMPASSO) * this.mult) % PASSOS;
    return this.dir > 0 ? giro : -giro;
  }

  xDaPeca(s) {
    let d = this.pos - s;
    d = ((d % PASSOS) + PASSOS + PASSOS / 2) % PASSOS - PASSOS / 2;
    return this.tx + d * this.passoW;
  }

  naFita(lx, ly) {
    return lx >= this.bx && lx <= this.bx + this.bw && ly >= this.by - 4 && ly <= this.by + this.bh + 4;
  }

  linhaEm(ly) { return limitar(Math.floor((ly - this.by) / this.linhaH), 0, LINHAS - 1); }

  baixo(p, lx, ly) {
    if (this.noBotao(lx, ly)) {
      if (!p.fantasma) { this.alternar(); this.botaoAperto = 1; }
      return;
    }
    if (!this.naFita(lx, ly)) return;
    const r = this.linhaEm(ly);
    const alvo = this.pecas.find((pc) => pc.r === r && Math.abs(this.xDaPeca(pc.s) - lx) < this.passoW * 0.7);
    if (alvo) {
      this.arrasto = { id: p.id, modo: 'peca', peca: alvo, moveu: false };
    } else {
      this.arrasto = { id: p.id, modo: 'fita', x0: lx, pos0: this.pos, ultX: lx, ultT: performance.now(), v: 0, moveu: false, r };
    }
  }

  mover(p, lx, ly, env) {
    const a = this.arrasto;
    if (!a || a.id !== p.id) return;
    if (a.modo === 'peca') {
      const r = this.linhaEm(ly);
      if (r !== a.peca.r) {
        a.peca.r = r;
        a.moveu = true;
        a.peca.flash = 1;
        env.tocar(this, midiDoGrau(LINHAS - 1 - r), { vel: 0.5, dur: 0.15 });
      }
    } else {
      const dx = lx - a.x0;
      if (Math.abs(dx) > 6) a.moveu = true;
      if (a.moveu) {
        const agora = performance.now();
        const dt = Math.max(1, agora - a.ultT) / 1000;
        const vInst = (lx - a.ultX) / this.passoW / dt;
        a.v = a.v * 0.6 + vInst * 0.4;
        a.ultX = lx; a.ultT = agora;
        this.pos = a.pos0 + dx / this.passoW;
      }
    }
  }

  cima(p, lx, ly, env) {
    const a = this.arrasto;
    if (!a || a.id !== p.id) return;
    this.arrasto = null;
    if (a.modo === 'peca') {
      if (!a.moveu) this.pecas.splice(this.pecas.indexOf(a.peca), 1);
    } else if (!a.moveu) {
      const s = ((Math.round(this.pos - (lx - this.tx) / this.passoW) % PASSOS) + PASSOS) % PASSOS;
      const r = a.r;
      const existente = this.pecas.find((pc) => pc.s === s && pc.r === r);
      if (!existente) {
        this.pecas.push({ s, r, flash: 1 });
        env.tocar(this, midiDoGrau(LINHAS - 1 - r), { vel: 0.45, dur: 0.15 });
      }
    } else {
      const base = this.velBase(env);
      this.empurrao = limitar(a.v, -80, 80) - base;
    }
  }

  velBase() {
    return this.tocando ? (musica.bpm / 60) * 4 * this.mult * this.dir : 0;
  }

  atualizar(dt, env) {
    this.posAnt = this.pos;
    const bat = batidaEm(env.agora);
    const solta = !this.arrasto || this.arrasto.modo !== 'fita' || !this.arrasto.moveu;
    if (this.espera && env.ligado && this.bAnt !== null && Math.floor(bat) > Math.floor(this.bAnt)) {
      // entra no tempo, já na posição do compasso
      this.espera = false;
      this.tocando = true;
      this.empurrao = 0;
      this.posAnt = this.posNoRelogio(Math.floor(bat)) - this.dir * 1e-4;
      this.pos = this.posNoRelogio(bat);
      this.pulso = 1;
    } else if (solta && env.ligado) {
      const base = this.velBase();
      let corr = 0;
      if (this.tocando && Math.abs(this.empurrao) < 0.5) {
        // depois de arranhada ou lançada, a fita volta devagar para o tempo
        let erro = (this.posNoRelogio(bat) - this.pos) % PASSOS;
        if (erro > PASSOS / 2) erro -= PASSOS;
        if (erro < -PASSOS / 2) erro += PASSOS;
        const lim = Math.abs(base) * 0.5;
        corr = limitar(erro * 3, -lim, lim);
      }
      this.pos += (base + this.empurrao + corr) * dt;
      this.empurrao *= Math.exp(-dt / 0.55);
      if (Math.abs(this.empurrao) < 0.01) this.empurrao = 0;
    }
    if (this.bAnt !== null && Math.floor(bat) > Math.floor(this.bAnt)) this.pulso = 1;
    this.bAnt = bat;
    this.pulso = Math.max(0, this.pulso - dt * 5);
    this.botaoAperto = Math.max(0, this.botaoAperto - dt * 6);
    // a posição se mantém num intervalo limitado para não perder precisão
    if (Math.abs(this.pos) > PASSOS * 1000) { this.pos %= PASSOS; this.posAnt = this.pos; }
    const a = this.posAnt, b = this.pos;
    if (a !== b && env.ligado) {
      const lo = Math.min(a, b), hi = Math.max(a, b);
      for (const pc of this.pecas) {
        const k = Math.ceil((lo - pc.s) / PASSOS - 1e-9);
        const xk = pc.s + PASSOS * k;
        if (xk > lo && xk <= hi && hi - lo < PASSOS) {
          const midi = midiDoGrau(LINHAS - 1 - pc.r);
          const vel = 0.55 + 0.4 * (1 - pc.r / LINHAS) * 0.5 + Math.random() * 0.1;
          env.tocar(this, midi, { vel, dur: sustenta(this.timbre) ? 0.28 : undefined });
          pc.flash = 1;
          this.gatilhoFlash = 1;
          env.onda(this.x + this.tx, this.y + this.by + (pc.r + 0.5) * this.linhaH, 0.5);
        }
      }
    }
    for (const pc of this.pecas) pc.flash = Math.max(0, pc.flash - dt * 3);
    this.gatilhoFlash = Math.max(0, this.gatilhoFlash - dt * 4);
  }

  desenhar(g) {
    this.desenharCorpo(g, COR.ambar);
    const { bx, by, bw, bh } = this;
    // a fita
    retArred(g, bx, by, bw, bh, 4);
    g.fillStyle = COR.grafiteFundo;
    g.fill();
    g.save();
    retArred(g, bx, by, bw, bh, 4);
    g.clip();
    // ripas que correm com a fita
    g.strokeStyle = 'rgba(228,230,231,0.09)';
    g.lineWidth = 1;
    for (let i = 0; i < PASSOS; i++) {
      const x = this.xDaPeca(i);
      g.beginPath();
      g.moveTo(x, by);
      g.lineTo(x, by + bh);
      g.stroke();
      if (i % 4 === 0) {
        g.fillStyle = 'rgba(228,230,231,0.22)';
        g.fillRect(x - 1, by + 1, 2, 4);
        g.fillRect(x - 1, by + bh - 5, 2, 4);
      }
    }
    // peças
    const lh = this.linhaH;
    for (const pc of this.pecas) {
      const x = this.xDaPeca(pc.s);
      const y = by + (pc.r + 0.5) * lh;
      const t = lh * 0.42 * (1 + pc.flash * 0.5);
      g.fillStyle = misturar(COR.ambar, '#FFFFFF', pc.flash * 0.7);
      g.beginPath();
      g.moveTo(x, y - t);
      g.lineTo(x + t * 0.95, y + t * 0.7);
      g.lineTo(x - t * 0.95, y + t * 0.7);
      g.closePath();
      g.fill();
    }
    g.restore();
    // gatilho (o fio vertical com bolinhas nas pontas, como no esboço)
    const tx = this.tx;
    g.strokeStyle = misturar(COR.grafite, COR.ambarClaro, this.gatilhoFlash);
    g.lineWidth = 2.5 + this.gatilhoFlash * 1.5;
    g.beginPath();
    g.moveTo(tx, by - 8);
    g.lineTo(tx, by + bh + 8);
    g.stroke();
    g.fillStyle = COR.grafite;
    g.beginPath(); g.arc(tx, by - 8, 4, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(tx, by + bh + 8, 4, 0, Math.PI * 2); g.fill();
    // botão de tocar: triângulo parado, quadrado tocando, triângulo piscando à espera do tempo
    const bxp = this.botX, byp = this.botY + this.botaoAperto * 1.5;
    g.fillStyle = COR.grafite;
    g.beginPath(); g.arc(bxp, byp, 11, 0, Math.PI * 2); g.fill();
    if (this.tocando) {
      g.strokeStyle = `rgba(251,176,64,${0.25 + this.pulso * 0.75})`;
      g.lineWidth = 2;
      g.beginPath(); g.arc(bxp, byp, 11 + this.pulso * 3, 0, Math.PI * 2); g.stroke();
      g.fillStyle = COR.ambar;
      g.fillRect(bxp - 4, byp - 4, 8, 8);
    } else {
      const piscar = this.espera ? 0.35 + 0.65 * (Math.sin(performance.now() / 70) * 0.5 + 0.5) : 1;
      g.fillStyle = `rgba(251,176,64,${piscar})`;
      g.beginPath();
      g.moveTo(bxp - 3.5, byp - 5.5);
      g.lineTo(bxp + 5.5, byp);
      g.lineTo(bxp - 3.5, byp + 5.5);
      g.closePath();
      g.fill();
    }
    const rot = (this.dir < 0 ? '◀' : '') + (this.mult === 1 ? '' : this.mult > 1 ? '×' + this.mult : '÷' + (1 / this.mult));
    if (rot) texto(g, rot, bxp, this.by + 6, { tam: 11, peso: 700, alinh: 'center', base: 'top' });
  }

  dados() {
    return { pecas: this.pecas.map(({ s, r }) => ({ s, r })), tocando: this.tocando, dir: this.dir, mult: this.mult, timbre: this.timbre };
  }

  estado() { return { pecas: this.pecas.map(({ s, r }) => ({ s, r })), tocando: this.tocando, dir: this.dir, mult: this.mult }; }
  restaurar(e) {
    this.pecas = e.pecas.map((p) => ({ ...p, flash: 0.6 }));
    this.alternar(!!e.tocando);
    this.dir = e.dir; this.mult = e.mult;
  }

  opcoes() {
    return [
      {
        nome: 'movimento',
        acoes: [
          { rotulo: this.tocando || this.espera ? 'parar' : 'tocar', fazer: () => this.alternar() },
          { rotulo: 'inverter', fazer: () => { this.dir *= -1; } },
          { rotulo: '×2', fazer: () => { this.mult = Math.min(4, this.mult * 2); } },
          { rotulo: '÷2', fazer: () => { this.mult = Math.max(0.25, this.mult / 2); } },
        ],
      },
      {
        nome: 'peças',
        acoes: [
          { rotulo: 'sortear', fazer: () => this.sortear() },
          { rotulo: 'limpar', fazer: () => { this.pecas = []; } },
        ],
      },
      opcaoTimbre(this),
    ];
  }

  sortear() {
    this.pecas = [];
    const n = 5 + Math.floor(Math.random() * 6);
    for (let i = 0; i < n; i++) {
      const s = Math.floor(Math.random() * PASSOS);
      const r = Math.floor(Math.random() * LINHAS);
      if (!this.pecas.find((p) => p.s === s)) this.pecas.push({ s, r, flash: 1 });
    }
  }
}

// ------------------------------------------------------------------
// Corda: esboço 4 de ideias_v1.pdf. Puxe a corda e solte para dedilhar.
// A ponte desliza e dobra a altura da corda que ainda vibra; ao soltar, ela escorrega até o traste da escala mais próximo.

export class Corda extends Objeto {
  static tipo = 'corda';
  static w = 3;
  static h = 1;
  static papel = 'fonte';
  static nome = 'corda';
  static dica = 'puxe a corda e solte; deslize a ponte para dobrar a nota';

  constructor(d = {}) {
    super(d);
    this.timbre = 'corda';
    this.material = d.material ?? 'nylon';
    this.oitava = d.oitava ?? 0;
    this.ponte = d.ponte ?? 0; // semitons acima da corda solta (0..12)
    this.pontoAlvo = null;
    this.voz = null;
    this.amp = 0;
    this.fase = 0;
    this.puxao = null; // {id, def, x}
    this.arrastoPonte = null;
  }

  get sy() { return this.fy + this.fh / 2; }
  get pinoX() { return this.fx + 16; }
  get xMax() { return this.fx + this.fw - 12; }
  get Lmax() { return this.xMax - this.pinoX; }
  xDaPonte(semi = this.ponte) { return this.pinoX + this.Lmax / Math.pow(2, semi / 12); }
  semiDoX(x) { return limitar(12 * Math.log2(this.Lmax / Math.max(1, x - this.pinoX)), 0, 12); }

  midiBase() { return midiDoGrau(0, this.oitava); }

  baixo(p, lx, ly) {
    const px = this.xDaPonte();
    if (Math.abs(lx - px) < 16) {
      this.arrastoPonte = { id: p.id };
      this.pontoAlvo = null;
      return;
    }
    if (lx > this.pinoX && lx < px) {
      this.puxao = { id: p.id, def: limitar(ly - this.sy, -26, 26), x: lx };
      if (Math.abs(ly - this.sy) > 20) this.puxao.def = 0;
    }
  }

  mover(p, lx, ly, env) {
    if (this.arrastoPonte?.id === p.id) {
      this.ponte = this.semiDoX(limitar(lx, this.xDaPonte(12), this.xMax));
      this.aplicarPonte();
      return;
    }
    const pu = this.puxao;
    if (pu?.id === p.id) {
      pu.x = limitar(lx, this.pinoX + 4, this.xDaPonte() - 4);
      const dedo = limitar(ly - this.sy, -30, 30);
      if (pu.solto) {
        // a corda escapou do dedo e vibra solta; atravessá-la de novo dedilha outra vez
        if (Math.sign(dedo) !== pu.lado && Math.abs(dedo) > 6) {
          this.dedilhar(env, 0.5);
          pu.lado = Math.sign(dedo);
        }
      } else if (Math.abs(dedo) >= 26) {
        this.dedilhar(env, Math.abs(dedo) / 26);
        this.puxao = { id: p.id, def: 0, x: pu.x, solto: true, lado: Math.sign(dedo) };
      } else {
        pu.def = dedo;
      }
    }
  }

  cima(p, lx, ly, env) {
    if (this.arrastoPonte?.id === p.id) {
      this.arrastoPonte = null;
      // escorrega até o traste mais próximo
      const tr = trastes();
      let melhor = tr[0];
      for (const t of tr) if (Math.abs(t - this.ponte) < Math.abs(melhor - this.ponte)) melhor = t;
      this.pontoAlvo = melhor;
      return;
    }
    const pu = this.puxao;
    if (pu?.id === p.id) {
      this.puxao = null;
      if (pu.solto) return;
      const forca = Math.abs(pu.def) > 3 ? Math.abs(pu.def) / 26 : 0.45;
      this.dedilhar(env, forca);
    }
  }

  dedilhar(env, forca) {
    if (this.voz) this.voz.parar(0.03);
    this.voz = env.tocar(this, this.midiBase(), { vel: limitar(forca, 0.2, 1), aco: this.material === 'aço', taxa: Math.pow(2, this.ponte / 12) });
    this.amp = 6 + forca * 10;
    env.onda(this.x + (this.pinoX + this.xDaPonte()) / 2, this.y + this.sy, forca);
  }

  aplicarPonte() {
    if (this.voz) this.voz.taxa(Math.pow(2, this.ponte / 12));
  }

  atualizar(dt) {
    if (this.pontoAlvo !== null) {
      const d = this.pontoAlvo - this.ponte;
      this.ponte += d * Math.min(1, dt * 9);
      if (Math.abs(d) < 0.01) { this.ponte = this.pontoAlvo; this.pontoAlvo = null; }
      this.aplicarPonte();
    }
    this.amp *= Math.exp(-dt * (this.material === 'aço' ? 0.9 : 1.6));
    this.fase += dt * (26 + this.ponte * 2.5);
  }

  desenhar(g) {
    this.desenharCorpo(g, COR.ambar);
    const y = this.sy;
    // escala (braço)
    retArred(g, this.pinoX - 6, y - 16, this.xMax - this.pinoX + 14, 32, 4);
    g.fillStyle = COR.grafiteFundo;
    g.fill();
    // trastes da escala
    const tr = trastes();
    for (const t of tr) {
      const x = this.xDaPonte(t);
      g.fillStyle = t === 0 || t === 12 ? COR.ambar : 'rgba(228,230,231,0.35)';
      g.fillRect(x - 1, y - 14, 2, t === 0 || t === 12 ? 28 : 6);
      g.fillRect(x - 1, y + 8, 2, t === 0 || t === 12 ? 0 : 6);
    }
    const px = this.xDaPonte();
    // corda
    g.strokeStyle = this.material === 'aço' ? '#E8ECEE' : '#F3E6CF';
    g.lineWidth = this.material === 'aço' ? 1.6 : 2.4;
    g.beginPath();
    g.moveTo(this.pinoX, y);
    if (this.puxao && !this.puxao.solto) {
      g.lineTo(this.puxao.x, y + this.puxao.def);
    } else {
      const meio = (this.pinoX + px) / 2;
      const desloc = Math.sin(this.fase) * this.amp;
      g.quadraticCurveTo(meio, y + desloc * 2, px, y);
    }
    g.lineTo(px, y);
    g.stroke();
    // resto da corda depois da ponte, abafado
    g.strokeStyle = 'rgba(243,230,207,0.3)';
    g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(px, y); g.lineTo(this.xMax + 4, y); g.stroke();
    // pino fixo
    g.fillStyle = COR.nevoa;
    g.beginPath(); g.arc(this.pinoX, y, 5, 0, Math.PI * 2); g.fill();
    g.fillStyle = COR.grafite;
    g.beginPath(); g.arc(this.pinoX, y, 2, 0, Math.PI * 2); g.fill();
    // ponte móvel
    bloco(g, px - 7, y - 20, 14, 36, { face: this.arrastoPonte ? COR.ambarClaro : COR.nevoaClara, prof: 3, raio: 3, aperto: this.arrastoPonte ? 0.6 : 0 });
    g.fillStyle = COR.grafite;
    g.fillRect(px - 1 + (this.arrastoPonte ? 2 : 0), y - 14 + (this.arrastoPonte ? 2 : 0), 2, 24);
    texto(g, nomeDoMidi(this.midiBase() + Math.round(this.ponte)), this.fx + this.fw - 6, this.fy + 9, { tam: 11, peso: 700, alinh: 'right' });
  }

  dados() { return { material: this.material, oitava: this.oitava, ponte: this.ponte }; }
  estado() { return { ponte: this.ponte }; }
  restaurar(e) { this.pontoAlvo = e.ponte; }

  opcoes() {
    return [
      {
        nome: 'material',
        chips: [{ rotulo: 'nylon', valor: 'nylon' }, { rotulo: 'aço', valor: 'aço' }],
        atual: () => this.material,
        mudar: (v) => { this.material = v; },
      },
      {
        nome: 'oitava',
        chips: [{ rotulo: 'grave', valor: -1 }, { rotulo: 'média', valor: 0 }, { rotulo: 'aguda', valor: 1 }],
        atual: () => this.oitava,
        mudar: (v) => { this.oitava = v; },
      },
    ];
  }
}

// ------------------------------------------------------------------
// Colisão: esboço 6 de ideias_v1.pdf e "triângulos colisão" de Objetos.pdf.
// Cada triângulo carrega um acorde (um grau por vértice). Ao bater nas paredes ou entre si,
// toca o vértice que bateu. Esfregar o dedo no campo agita tudo.

const VISCOSIDADE = { 'vácuo': 0, 'água': 0.35, 'mel': 1.8 };

export class Colisao extends Objeto {
  static tipo = 'colisao';
  static w = 3;
  static h = 2;
  static papel = 'fonte';
  static nome = 'colisão';
  static dica = 'toque o vazio para criar triângulos, esfregue para agitar';

  constructor(d = {}) {
    super(d);
    this.timbre = d.timbre ?? 'sino';
    this.visc = d.visc ?? 'água';
    this.R = 13;
    this.tris = (d.tris || []).map((t) => this.novoTri(t.x, t.y, t.base));
    if (!d.tris) {
      this.tris.push(this.novoTri(60, 50, 0), this.novoTri(150, 90, 2), this.novoTri(110, 40, 4));
    }
    this.toques = new Map();
    this.faiscas = [];
  }

  get cx0() { return this.fx + 10; }
  get cy0() { return this.fy + 10; }
  get cw() { return this.fw - 20; }
  get ch() { return this.fh - 20; }

  novoTri(x, y, base = Math.floor(Math.random() * 5)) {
    const ang = Math.random() * Math.PI * 2;
    const v = 40 + Math.random() * 50;
    return { x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, a: Math.random() * 6, va: (Math.random() - 0.5) * 2, base, flash: [0, 0, 0], espera: 0 };
  }

  vertices(t) {
    const out = [];
    for (let k = 0; k < 3; k++) {
      const a = t.a + (k * Math.PI * 2) / 3 - Math.PI / 2;
      out.push([t.x + Math.cos(a) * this.R * 1.25, t.y + Math.sin(a) * this.R * 1.25]);
    }
    return out;
  }

  soar(env, t, k, forca) {
    if (t.espera > 0) return;
    const grau = t.base + k * 2; // tríade: 1, 3, 5
    env.tocar(this, midiDoGrau(grau), { vel: limitar(forca, 0.12, 1), dur: sustenta(this.timbre) ? 0.35 : undefined });
    t.flash[k] = 1;
    t.espera = 0.07;
  }

  baixo(p, lx, ly) {
    const t = this.tris.find((t) => Math.hypot(t.x - lx, t.y - ly) < this.R + 10);
    if (t) this.toques.set(p.id, { modo: 'pega', t, lx, ly, vx: 0, vy: 0, tempo: performance.now(), moveu: false });
    else this.toques.set(p.id, { modo: 'esfrega', lx, ly, x0: lx, y0: ly, tempo: performance.now(), moveu: false });
  }

  mover(p, lx, ly) {
    const to = this.toques.get(p.id);
    if (!to) return;
    const agora = performance.now();
    const dt = Math.max(1, agora - to.tempo) / 1000;
    const vx = (lx - to.lx) / dt, vy = (ly - to.ly) / dt;
    if (to.modo === 'pega') {
      to.t.x = limitar(lx, this.cx0 + this.R, this.cx0 + this.cw - this.R);
      to.t.y = limitar(ly, this.cy0 + this.R, this.cy0 + this.ch - this.R);
      to.vx = to.vx * 0.5 + vx * 0.5;
      to.vy = to.vy * 0.5 + vy * 0.5;
      to.t.vx = 0; to.t.vy = 0;
    } else {
      if (Math.hypot(lx - to.x0, ly - to.y0) > 6) to.moveu = true;
      for (const t of this.tris) {
        const d = Math.hypot(t.x - lx, t.y - ly);
        if (d < 70) {
          const f = (1 - d / 70) * 0.5;
          t.vx += vx * f * dt * 6 + (Math.random() - 0.5) * 30;
          t.vy += vy * f * dt * 6 + (Math.random() - 0.5) * 30;
          t.va += (Math.random() - 0.5) * 2;
        }
      }
    }
    to.lx = lx; to.ly = ly; to.tempo = agora;
  }

  cima(p, lx, ly, env) {
    const to = this.toques.get(p.id);
    this.toques.delete(p.id);
    if (!to) return;
    if (to.modo === 'pega') {
      to.t.vx = limitar(to.vx, -600, 600);
      to.t.vy = limitar(to.vy, -600, 600);
    } else if (!to.moveu && this.tris.length < 8) {
      const t = this.novoTri(limitar(lx, this.cx0 + this.R, this.cx0 + this.cw - this.R), limitar(ly, this.cy0 + this.R, this.cy0 + this.ch - this.R));
      this.tris.push(t);
      this.soar(env, t, 0, 0.5);
    }
  }

  atualizar(dt, env) {
    const visc = VISCOSIDADE[this.visc] ?? 0.35;
    const R = this.R;
    const x0 = this.cx0 + R, x1 = this.cx0 + this.cw - R, y0 = this.cy0 + R, y1 = this.cy0 + this.ch - R;
    const pegos = new Set([...this.toques.values()].filter((t) => t.modo === 'pega').map((t) => t.t));
    for (const t of this.tris) {
      t.espera = Math.max(0, t.espera - dt);
      for (let k = 0; k < 3; k++) t.flash[k] = Math.max(0, t.flash[k] - dt * 3);
      if (pegos.has(t)) continue;
      // vagar: um passeio aleatório suave
      t.vx += (Math.random() - 0.5) * 60 * dt * (visc > 1 ? 2 : 1);
      t.vy += (Math.random() - 0.5) * 60 * dt * (visc > 1 ? 2 : 1);
      const amort = Math.exp(-visc * dt);
      t.vx *= amort; t.vy *= amort;
      const vel = Math.hypot(t.vx, t.vy);
      if (vel > 700) { t.vx *= 700 / vel; t.vy *= 700 / vel; }
      if (vel < 14 && visc < 1) { t.vx *= 1.02; t.vy *= 1.02; }
      t.x += t.vx * dt; t.y += t.vy * dt;
      t.a += t.va * dt;
      t.va *= Math.exp(-0.6 * dt);
      // paredes
      const bater = (eixo, lim, sinal) => {
        const vn = Math.abs(eixo === 'x' ? t.vx : t.vy);
        if (eixo === 'x') { t.x = lim; t.vx = sinal * Math.abs(t.vx) * 0.93; }
        else { t.y = lim; t.vy = sinal * Math.abs(t.vy) * 0.93; }
        t.va += (Math.random() - 0.5) * 3;
        if (vn > 16) {
          const vs = this.vertices(t);
          let k = 0, melhor = Infinity;
          vs.forEach(([vx, vy], i) => {
            const d = eixo === 'x' ? Math.abs(vx - (sinal > 0 ? x0 - R : x1 + R)) : Math.abs(vy - (sinal > 0 ? y0 - R : y1 + R));
            if (d < melhor) { melhor = d; k = i; }
          });
          this.soar(env, t, k, vn / 320);
          this.faiscas.push({ x: vs[k][0], y: vs[k][1], v: 1, eixo });
        }
      };
      if (t.x < x0) bater('x', x0, 1);
      if (t.x > x1) bater('x', x1, -1);
      if (t.y < y0) bater('y', y0, 1);
      if (t.y > y1) bater('y', y1, -1);
    }
    // triângulo contra triângulo
    for (let i = 0; i < this.tris.length; i++) {
      for (let j = i + 1; j < this.tris.length; j++) {
        const a = this.tris[i], b = this.tris[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > 0 && d < R * 2.1) {
          const nx = dx / d, ny = dy / d;
          const sob = (R * 2.1 - d) / 2;
          a.x -= nx * sob; a.y -= ny * sob; b.x += nx * sob; b.y += ny * sob;
          const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
          if (rel > 0) {
            a.vx -= rel * nx; a.vy -= rel * ny;
            b.vx += rel * nx; b.vy += rel * ny;
            if (rel > 20) {
              this.soar(env, a, Math.floor(Math.random() * 3), rel / 360);
              this.soar(env, b, Math.floor(Math.random() * 3), rel / 360);
              this.faiscas.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, v: 1, eixo: 'c' });
            }
          }
        }
      }
    }
    for (const f of this.faiscas) f.v -= dt * 4;
    this.faiscas = this.faiscas.filter((f) => f.v > 0);
  }

  desenhar(g) {
    this.desenharCorpo(g, COR.ambar);
    retArred(g, this.cx0, this.cy0, this.cw, this.ch, 8);
    g.fillStyle = COR.grafiteFundo;
    g.fill();
    // textura do meio: mais densa quanto mais viscoso
    const visc = VISCOSIDADE[this.visc] ?? 0.35;
    if (visc > 0) {
      g.fillStyle = `rgba(228,230,231,${0.05 + visc * 0.03})`;
      for (let i = 0; i < 26; i++) {
        const x = this.cx0 + ((i * 37) % this.cw);
        const y = this.cy0 + ((i * 53) % this.ch);
        g.fillRect(x, y, 1.5, 1.5);
      }
    }
    for (const f of this.faiscas) {
      g.strokeStyle = `rgba(255,212,138,${f.v})`;
      g.lineWidth = 2;
      const r = 4 + (1 - f.v) * 12;
      g.beginPath();
      g.arc(f.x, f.y, r, 0, Math.PI * 2);
      g.stroke();
    }
    for (const t of this.tris) {
      const vs = this.vertices(t);
      g.fillStyle = COR.nevoa;
      g.beginPath();
      g.moveTo(vs[0][0], vs[0][1]); g.lineTo(vs[1][0], vs[1][1]); g.lineTo(vs[2][0], vs[2][1]);
      g.closePath();
      g.fill();
      // triângulo interno invertido, como no desenho a caneta
      g.fillStyle = COR.grafiteFundo;
      g.beginPath();
      const mids = [0, 1, 2].map((k) => [(vs[k][0] + vs[(k + 1) % 3][0]) / 2, (vs[k][1] + vs[(k + 1) % 3][1]) / 2]);
      g.moveTo(...mids[0]); g.lineTo(...mids[1]); g.lineTo(...mids[2]);
      g.closePath();
      g.fill();
      vs.forEach(([x, y], k) => {
        if (t.flash[k] > 0.02) {
          g.fillStyle = CUBOS[(t.base + k) % 4];
          g.beginPath();
          g.arc(x, y, 3 + t.flash[k] * 5, 0, Math.PI * 2);
          g.fill();
        }
      });
    }
  }

  dados() { return { timbre: this.timbre, visc: this.visc, tris: this.tris.map((t) => ({ x: Math.round(t.x), y: Math.round(t.y), base: t.base })) }; }
  estado() { return { tris: this.tris.map((t) => ({ x: t.x, y: t.y, vx: t.vx, vy: t.vy, base: t.base })) }; }
  restaurar(e) {
    this.tris = e.tris.map((s) => ({ ...this.novoTri(s.x, s.y, s.base), vx: s.vx, vy: s.vy }));
  }

  opcoes() {
    return [
      {
        nome: 'meio',
        chips: Object.keys(VISCOSIDADE).map((v) => ({ rotulo: v, valor: v })),
        atual: () => this.visc,
        mudar: (v) => { this.visc = v; },
      },
      {
        nome: 'triângulos',
        acoes: [
          { rotulo: 'sacudir', fazer: () => this.tris.forEach((t) => { t.vx += (Math.random() - 0.5) * 700; t.vy += (Math.random() - 0.5) * 700; }) },
          { rotulo: 'mais um', fazer: () => { if (this.tris.length < 8) this.tris.push(this.novoTri(this.cx0 + this.cw / 2, this.cy0 + this.ch / 2)); } },
          { rotulo: 'menos um', fazer: () => { this.tris.pop(); } },
        ],
      },
      opcaoTimbre(this),
    ];
  }
}

