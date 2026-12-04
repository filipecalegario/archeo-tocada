// Moduladores: produzem um valor 0..1 que altera as fontes encostadas.
// "bipolar" quer dizer que o repouso fica no meio (0,5): usado como altura, sobe e desce a nota.

import { Objeto } from './base.js';
import { COR, CUBOS, retArred, texto, misturar, limitar, bloco } from '../draw.js';

function trilho(g, x, y, h) {
  retArred(g, x - 4, y, 8, h, 4);
  g.fillStyle = COR.grafiteFundo;
  g.fill();
}

// ------------------------------------------------------------------
// Slider: SliderSoundObject.swift. Gruda no meio, como o original (distanceToSnap).

export class Slider extends Objeto {
  static tipo = 'slider';
  static w = 1;
  static h = 3;
  static nome = 'slider';
  static dica = 'arraste; o meio tem um ímã';
  static bipolar = true;

  constructor(d = {}) {
    super(d);
    this.v = d.v ?? 0.5;
    this.alvo = null;
    this.dedo = null;
  }

  get ty0() { return this.fy + 16; }
  get ty1() { return this.fy + this.fh - 16; }

  valor() { return this.v; }

  definir(ly) {
    let v = 1 - (ly - this.ty0) / (this.ty1 - this.ty0);
    v = limitar(v);
    if (Math.abs(v - 0.5) < 0.035) v = 0.5;
    this.v = v;
    this.alvo = null;
  }

  baixo(p, lx, ly) { this.dedo = p.id; this.definir(ly); }
  mover(p, lx, ly) { if (this.dedo === p.id) this.definir(ly); }
  cima(p) { if (this.dedo === p.id) this.dedo = null; }

  atualizar(dt) {
    if (this.alvo !== null) {
      this.v += (this.alvo - this.v) * Math.min(1, dt * 7);
      if (Math.abs(this.alvo - this.v) < 0.002) { this.v = this.alvo; this.alvo = null; }
    }
  }

  desenhar(g) {
    this.desenharCorpo(g, COR.grafite);
    const cx = this.fx + this.fw / 2;
    const { ty0, ty1 } = this;
    for (let i = 0; i <= 10; i++) {
      const y = ty0 + ((ty1 - ty0) * i) / 10;
      const w = i === 5 ? 14 : i % 5 === 0 ? 10 : 5;
      g.fillStyle = i === 5 ? COR.ambar : 'rgba(228,230,231,0.35)';
      g.fillRect(cx + 9, y - 0.75, w, 1.5);
    }
    trilho(g, cx, ty0, ty1 - ty0);
    const hy = ty0 + (1 - this.v) * (ty1 - ty0);
    // preenchimento a partir do meio, mostrando o desvio
    g.fillStyle = COR.ambar;
    const meio = (ty0 + ty1) / 2;
    g.fillRect(cx - 2, Math.min(meio, hy), 4, Math.abs(meio - hy));
    bloco(g, cx - 20, hy - 10, 40, 20, { face: this.dedo ? COR.ambarClaro : COR.ambar, prof: 4, raio: 4, aperto: this.dedo ? 0.7 : 0 });
    g.fillStyle = COR.grafite;
    const o = this.dedo ? 2.8 : 0;
    for (let i = -1; i <= 1; i++) g.fillRect(cx - 9 + o, hy + i * 4 - 0.75 + o, 18, 1.5);
  }

  dados() { return { v: this.v }; }
  estado() { return { v: this.v }; }
  restaurar(e) { this.alvo = e.v; }
}

// ------------------------------------------------------------------
// Mola: SpringSoundObject.swift (frequência 2 Hz, quase sem amortecimento, restituição 0,6).
// Repousa no meio; puxe e solte para um vibrato que morre devagar.

export class Mola extends Objeto {
  static tipo = 'mola';
  static w = 1;
  static h = 3;
  static nome = 'mola';
  static dica = 'puxe e solte: ela vibra sozinha';
  static bipolar = true;

  constructor(d = {}) {
    super(d);
    this.my = 0.5; // 0 topo, 1 base (normalizado no curso)
    this.vy = 0;
    this.k = d.k ?? 1.8; // frequência em Hz
    this.amort = d.amort ?? 0.25;
    this.alcance = d.alcance ?? 0.6; // semitons para cada lado quando mexe na altura
    this.dedo = null;
  }

  get cy0() { return this.fy + 30; }
  get cy1() { return this.fy + this.fh - 14; }

  valor() { return 1 - this.my; }

  baixo(p, lx, ly) {
    this.dedo = { id: p.id, ult: ly, t: performance.now(), v: 0, off: this.yPx() - ly };
  }

  yPx() { return this.cy0 + this.my * (this.cy1 - this.cy0); }

  mover(p, lx, ly) {
    const d = this.dedo;
    if (!d || d.id !== p.id) return;
    const agora = performance.now();
    const dt = Math.max(1, agora - d.t) / 1000;
    const ny = limitar((ly + d.off - this.cy0) / (this.cy1 - this.cy0));
    d.v = d.v * 0.5 + ((ny - this.my) / dt) * 0.5;
    this.my = ny;
    d.t = agora;
  }

  cima(p) {
    if (this.dedo?.id !== p.id) return;
    this.vy = limitar(this.dedo.v, -12, 12);
    this.dedo = null;
  }

  atualizar(dt) {
    if (this.dedo) return;
    const w = 2 * Math.PI * this.k;
    // integração semi-implícita em subpassos para estabilidade
    const n = 4;
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      const a = -w * w * (this.my - 0.5) - this.amort * 2 * this.vy;
      this.vy += a * h;
      this.my += this.vy * h;
      if (this.my < 0) { this.my = 0; this.vy = Math.abs(this.vy) * 0.6; }
      if (this.my > 1) { this.my = 1; this.vy = -Math.abs(this.vy) * 0.6; }
    }
  }

  desenhar(g) {
    this.desenharCorpo(g, COR.grafite);
    const cx = this.fx + this.fw / 2;
    // âncora
    g.fillStyle = COR.grafiteFundo;
    retArred(g, this.fx + 8, this.fy + 8, this.fw - 16, 10, 3);
    g.fill();
    // linha de repouso
    g.strokeStyle = 'rgba(251,176,64,0.5)';
    g.setLineDash([3, 4]);
    g.beginPath();
    const ry = this.cy0 + 0.5 * (this.cy1 - this.cy0);
    g.moveTo(this.fx + 6, ry); g.lineTo(this.fx + this.fw - 6, ry);
    g.stroke();
    g.setLineDash([]);
    // espiras
    const hy = this.yPx();
    const topo = this.fy + 18, fim = hy - 10;
    const espiras = 11;
    g.strokeStyle = COR.nevoa;
    g.lineWidth = 2;
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(cx, topo);
    for (let i = 0; i <= espiras * 2; i++) {
      const y = topo + 4 + ((fim - topo - 4) * i) / (espiras * 2);
      const x = cx + (i === espiras * 2 ? 0 : i % 2 ? 15 : -15);
      g.lineTo(x, y);
    }
    g.stroke();
    // corpo móvel
    bloco(g, cx - 22, hy - 10, 44, 22, { face: this.dedo ? COR.salmao : COR.ambar, prof: 4, raio: 4 });
    g.fillStyle = COR.grafite;
    g.beginPath();
    g.moveTo(cx - 6, hy - 3); g.lineTo(cx + 6, hy - 3); g.lineTo(cx, hy + 5);
    g.closePath();
    g.fill();
  }

  estado() { return { y: this.my, vy: this.vy }; }
  restaurar(e) { this.my = e.y; this.vy = e.vy; }
  dados() { return { k: this.k, amort: this.amort, alcance: this.alcance }; }

  opcoes() {
    return [
      {
        nome: 'alcance na altura',
        chips: [{ rotulo: 'vibrato', valor: 0.6 }, { rotulo: 'um tom', valor: 2 }, { rotulo: 'quinta', valor: 7 }, { rotulo: 'oitava', valor: 12 }],
        atual: () => this.alcance,
        mudar: (v) => { this.alcance = v; },
      },
      {
        nome: 'rigidez',
        chips: [{ rotulo: 'frouxa', valor: 0.8 }, { rotulo: 'média', valor: 1.8 }, { rotulo: 'dura', valor: 4.5 }],
        atual: () => this.k,
        mudar: (v) => { this.k = v; },
      },
      {
        nome: 'amortecimento',
        chips: [{ rotulo: 'quase nenhum', valor: 0.04 }, { rotulo: 'pouco', valor: 0.25 }, { rotulo: 'muito', valor: 1.4 }],
        atual: () => this.amort,
        mudar: (v) => { this.amort = v; },
      },
    ];
  }
}

// ------------------------------------------------------------------
// Roleta: RouletteSoundObject.swift (atrito angular 0,2; botão central desliga o atrito).
// O valor é o ângulo da roda: girando, vira uma rampa que se repete.

export class Roleta extends Objeto {
  static tipo = 'roleta';
  static w = 2;
  static h = 2;
  static nome = 'roleta';
  static dica = 'gire e solte; o centro liga e desliga o atrito';

  constructor(d = {}) {
    super(d);
    this.ang = d.ang ?? 0;
    this.w0 = 0;
    this.atrito = d.atrito ?? true;
    this.dedo = null;
    this.estalo = 0;
    this.setorAnt = 0;
  }

  get ccx() { return this.fx + this.fw / 2; }
  get ccy() { return this.fy + this.fh / 2; }
  get raio() { return Math.min(this.fw, this.fh) / 2 - 10; }

  valor() {
    const a = ((this.ang % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    return a / (Math.PI * 2);
  }

  baixo(p, lx, ly) {
    const dx = lx - this.ccx, dy = ly - this.ccy;
    if (Math.hypot(dx, dy) < 17) {
      this.dedo = { id: p.id, centro: true };
      return;
    }
    this.dedo = { id: p.id, a0: Math.atan2(dy, dx), ang0: this.ang, t: performance.now(), ult: this.ang, v: 0 };
    this.w0 = 0;
  }

  mover(p, lx, ly) {
    const d = this.dedo;
    if (!d || d.id !== p.id || d.centro) return;
    const a = Math.atan2(ly - this.ccy, lx - this.ccx);
    let delta = a - d.a0;
    delta = Math.atan2(Math.sin(delta), Math.cos(delta));
    d.a0 = a;
    const novo = this.ang + delta;
    const agora = performance.now();
    const dt = Math.max(1, agora - d.t) / 1000;
    d.v = d.v * 0.5 + (delta / dt) * 0.5;
    d.t = agora;
    this.ang = novo;
  }

  cima(p, lx, ly) {
    const d = this.dedo;
    if (!d || d.id !== p.id) return;
    if (d.centro && Math.hypot(lx - this.ccx, ly - this.ccy) < 20) this.atrito = !this.atrito;
    else if (!d.centro) this.w0 = limitar(d.v, -40, 40);
    this.dedo = null;
  }

  atualizar(dt) {
    if (!this.dedo || this.dedo.centro) {
      this.ang += this.w0 * dt;
      if (this.atrito) this.w0 *= Math.exp(-0.32 * dt);
    }
    const setor = Math.floor(this.valor() * 8);
    if (setor !== this.setorAnt) { this.estalo = 1; this.setorAnt = setor; }
    this.estalo = Math.max(0, this.estalo - dt * 9);
  }

  desenhar(g) {
    this.desenharCorpo(g, COR.grafite);
    const { ccx, ccy, raio } = this;
    g.save();
    g.translate(ccx, ccy);
    g.rotate(this.ang);
    for (let i = 0; i < 8; i++) {
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, raio, (i * Math.PI) / 4, ((i + 1) * Math.PI) / 4);
      g.closePath();
      g.fillStyle = CUBOS[i % 4];
      g.fill();
      g.strokeStyle = COR.grafite;
      g.lineWidth = 2;
      g.stroke();
    }
    g.restore();
    g.strokeStyle = COR.grafiteFundo;
    g.lineWidth = 4;
    g.beginPath(); g.arc(ccx, ccy, raio + 1, 0, Math.PI * 2); g.stroke();
    // ponteiro fixo no topo
    const py = ccy - raio - 2 + this.estalo * 3;
    g.fillStyle = COR.nevoaClara;
    g.beginPath();
    g.moveTo(ccx - 7, py - 9); g.lineTo(ccx + 7, py - 9); g.lineTo(ccx, py + 6);
    g.closePath();
    g.fill();
    // botão central
    const ap = this.dedo?.centro ? 2 : 0;
    g.fillStyle = COR.grafiteFundo;
    g.beginPath(); g.arc(ccx + 2, ccy + 2, 15, 0, Math.PI * 2); g.fill();
    g.fillStyle = this.atrito ? COR.grafite : COR.nevoaClara;
    g.beginPath(); g.arc(ccx + ap, ccy + ap, 15, 0, Math.PI * 2); g.fill();
    texto(g, this.atrito ? '' : '∞', ccx + ap, ccy + ap + 1, { tam: 17, peso: 800, cor: COR.grafite });
  }

  dados() { return { atrito: this.atrito }; }
  estado() { return { ang: this.ang, w0: this.w0, atrito: this.atrito }; }
  restaurar(e) { this.ang = e.ang; this.w0 = e.w0; this.atrito = e.atrito; }
}

// ------------------------------------------------------------------
// Térmico: ThermalSoundObject.swift (esquenta 1,6/s com o dedo, esfria 0,4/s).
// Novidade, tirada do esboço "termômetro de toques": mexer o dedo esquenta mais rápido.

export class Termico extends Objeto {
  static tipo = 'termico';
  static w = 2;
  static h = 2;
  static nome = 'térmico';
  static dica = 'encoste e esquente; mexer o dedo esquenta mais';

  constructor(d = {}) {
    super(d);
    this.calor = [0, 0, 0, 0];
    this.dedos = new Map();
    this.t = 0;
  }

  valor() { return limitar((this.calor[0] + this.calor[1] + this.calor[2] + this.calor[3]) / 2); }

  quadrante(lx, ly) {
    const q = (lx > this.fx + this.fw / 2 ? 1 : 0) + (ly > this.fy + this.fh / 2 ? 2 : 0);
    return q;
  }

  baixo(p, lx, ly) { this.dedos.set(p.id, { lx, ly, vel: 0, t: performance.now() }); }
  mover(p, lx, ly) {
    const d = this.dedos.get(p.id);
    if (!d) return;
    const agora = performance.now();
    const dt = Math.max(1, agora - d.t) / 1000;
    d.vel = d.vel * 0.7 + (Math.hypot(lx - d.lx, ly - d.ly) / dt) * 0.3;
    d.lx = limitar(lx, this.fx, this.fx + this.fw); d.ly = limitar(ly, this.fy, this.fy + this.fh); d.t = agora;
  }
  cima(p) { this.dedos.delete(p.id); }

  atualizar(dt) {
    this.t += dt;
    const tocados = [0, 0, 0, 0];
    for (const d of this.dedos.values()) {
      const q = this.quadrante(d.lx, d.ly);
      tocados[q] = Math.max(tocados[q], 1 + Math.min(2.5, d.vel / 300));
      d.vel *= Math.exp(-dt * 4);
    }
    for (let q = 0; q < 4; q++) {
      if (tocados[q]) this.calor[q] = Math.min(1, this.calor[q] + dt * 1.6 * tocados[q] * 0.5);
      else this.calor[q] = Math.max(0, this.calor[q] - dt * 0.4 * 0.5);
    }
  }

  corDoCalor(c) {
    if (c < 0.33) return misturar(COR.grafiteFundo, COR.ferrugem, c / 0.33);
    if (c < 0.75) return misturar(COR.ferrugem, COR.ambar, (c - 0.33) / 0.42);
    return misturar(COR.ambar, '#FFF1D6', (c - 0.75) / 0.25);
  }

  desenhar(g) {
    this.desenharCorpo(g, COR.grafite);
    const m = 8, gap = 4;
    const qw = (this.fw - m * 2 - gap) / 2, qh = (this.fh - m * 2 - gap) / 2;
    for (let q = 0; q < 4; q++) {
      const x = this.fx + m + (q % 2) * (qw + gap);
      const y = this.fy + m + Math.floor(q / 2) * (qh + gap);
      retArred(g, x, y, qw, qh, 5);
      g.fillStyle = this.corDoCalor(this.calor[q]);
      g.fill();
      const c = this.calor[q];
      if (c > 0.25) {
        // ar quente subindo
        g.save();
        retArred(g, x, y, qw, qh, 5);
        g.clip();
        g.strokeStyle = `rgba(255,255,255,${(c - 0.25) * 0.35})`;
        g.lineWidth = 1.5;
        for (let i = 0; i < 3; i++) {
          const bx = x + qw * (0.25 + i * 0.25);
          g.beginPath();
          for (let s = 0; s <= 12; s++) {
            const yy = y + qh - (s / 12) * qh;
            const xx = bx + Math.sin(this.t * 5 + s * 0.7 + i * 2) * 3 * c;
            if (s === 0) g.moveTo(xx, yy); else g.lineTo(xx, yy);
          }
          g.stroke();
        }
        g.restore();
      }
    }
    // marca do dedo: uma digital desenhada
    for (const d of this.dedos.values()) {
      g.strokeStyle = 'rgba(61,59,60,0.55)';
      g.lineWidth = 1.2;
      for (let r = 4; r < 16; r += 3) {
        g.beginPath();
        g.ellipse(d.lx, d.ly, r * 0.8, r, 0.3, 0.3, Math.PI * 2 - 0.4);
        g.stroke();
      }
    }
  }

  estado() { return { calor: [...this.calor] }; }
  restaurar(e) { this.calor = [...e.calor]; }
}

// ------------------------------------------------------------------
// Gosma elástica: Objetos.pdf ("mesmo funcionamento da mola, porém com liberdade para os lados").
// O valor é o quanto ela está esticada; solta, ela balança em duas dimensões.

export class Gosma extends Objeto {
  static tipo = 'gosma';
  static w = 1;
  static h = 3;
  static nome = 'gosma';
  static dica = 'estique em qualquer direção e solte';

  constructor(d = {}) {
    super(d);
    this.bx = this.restX; this.by = this.restY;
    this.vx = 0; this.vy = 0;
    this.dedo = null;
  }

  get ax() { return this.fx + this.fw / 2; }
  get ay() { return this.fy + 14; }
  get restX() { return this.ax; }
  get restY() { return this.fy + this.fh * 0.36; }

  valor() {
    return limitar(Math.hypot(this.bx - this.restX, this.by - this.restY) / (this.fh * 0.55));
  }

  baixo(p, lx, ly) {
    if (Math.hypot(lx - this.bx, ly - this.by) < 34 || ly > this.ay + 10) {
      this.dedo = { id: p.id, off: [this.bx - lx, this.by - ly], t: performance.now(), vx: 0, vy: 0 };
      this.vx = 0; this.vy = 0;
    }
  }

  mover(p, lx, ly) {
    const d = this.dedo;
    if (!d || d.id !== p.id) return;
    const agora = performance.now();
    const dt = Math.max(1, agora - d.t) / 1000;
    const nx = limitar(lx + d.off[0], this.fx - 26, this.fx + this.fw + 26);
    const ny = limitar(ly + d.off[1], this.ay + 8, this.fy + this.fh + 20);
    d.vx = d.vx * 0.5 + ((nx - this.bx) / dt) * 0.5;
    d.vy = d.vy * 0.5 + ((ny - this.by) / dt) * 0.5;
    this.bx = nx; this.by = ny; d.t = agora;
  }

  cima(p) {
    if (this.dedo?.id !== p.id) return;
    this.vx = limitar(this.dedo.vx, -1500, 1500);
    this.vy = limitar(this.dedo.vy, -1500, 1500);
    this.dedo = null;
  }

  atualizar(dt) {
    if (this.dedo) return;
    const k = 70, c = 1.1;
    const n = 3, h = dt / n;
    for (let i = 0; i < n; i++) {
      this.vx += (-k * (this.bx - this.restX) - c * this.vx) * h;
      this.vy += (-k * (this.by - this.restY) - c * this.vy) * h;
      this.bx += this.vx * h;
      this.by += this.vy * h;
    }
  }

  desenhar(g) {
    this.desenharCorpo(g, COR.grafite);
    const { ax, ay, bx, by } = this;
    // barra em T
    g.fillStyle = COR.grafiteFundo;
    retArred(g, this.fx + 10, ay - 6, this.fw - 20, 8, 3);
    g.fill();
    const est = this.valor();
    const rb = 15 - est * 5;
    // o corpo: uma fileira de círculos ao longo de uma curva que atrasa em relação ao movimento
    const mx = (ax + bx) / 2 - this.vx * 0.02, my = (ay + by) / 2 - this.vy * 0.02;
    g.fillStyle = COR.salmao;
    const passos = 22;
    for (let i = 0; i <= passos; i++) {
      const t = i / passos;
      const x = (1 - t) * (1 - t) * ax + 2 * (1 - t) * t * mx + t * t * bx;
      const y = (1 - t) * (1 - t) * ay + 2 * (1 - t) * t * my + t * t * by;
      const r = 3.5 + Math.pow(t, 3) * (rb - 3.5);
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.beginPath();
    g.ellipse(bx - rb * 0.35, by - rb * 0.35, rb * 0.28, rb * 0.18, -0.6, 0, Math.PI * 2);
    g.fill();
  }

  estado() { return { bx: this.bx, by: this.by, vx: this.vx, vy: this.vy }; }
  restaurar(e) { Object.assign(this, e); }
}
