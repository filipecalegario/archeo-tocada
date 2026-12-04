// A bancada: grade, ocupação, vizinhança e as "soldas" entre moduladores e fontes.
// A regra espacial vem do PlayScene.swift: o lado em que o modulador encosta define o que ele faz.

import { C, COLS, ROWS } from './objects/base.js';
import { COR, retArred, limitar, FONTE } from './draw.js';

export const LADOS = {
  cima: { rotulo: 'volume', padrao: 0.85 },
  baixo: { rotulo: 'altura', padrao: 0.5 },
  esq: { rotulo: 'espaço', padrao: 0.18 },
  dir: { rotulo: 'brilho', padrao: 0.86 },
};

export class Bancada {
  constructor() {
    this.objetos = [];
    this.soldas = [];
  }

  cabe(obj, gx, gy, ignorar = obj) {
    if (gx < 0 || gy < 0 || gx + obj.w > COLS || gy + obj.h > ROWS) return false;
    for (const o of this.objetos) {
      if (o === ignorar || o.flutuando) continue;
      if (gx < o.gx + o.w && o.gx < gx + obj.w && gy < o.gy + o.h && o.gy < gy + obj.h) return false;
    }
    return true;
  }

  // procura a vaga livre mais próxima de (gx, gy)
  vagaPerto(obj, gx, gy) {
    let melhor = null, dist = Infinity;
    for (let y = 0; y <= ROWS - obj.h; y++) {
      for (let x = 0; x <= COLS - obj.w; x++) {
        if (!this.cabe(obj, x, y)) continue;
        const d = (x - gx) ** 2 + (y - gy) ** 2;
        if (d < dist) { dist = d; melhor = { gx: x, gy: y }; }
      }
    }
    return melhor;
  }

  adicionar(o) { this.objetos.push(o); this.ligar(); }

  remover(o) {
    const i = this.objetos.indexOf(o);
    if (i >= 0) this.objetos.splice(i, 1);
    o.soltar();
    this.ligar();
  }

  buscar(id) { return this.objetos.find((o) => o.id === id); }

  noPonto(px, py) {
    for (let i = this.objetos.length - 1; i >= 0; i--) {
      const o = this.objetos[i];
      if (!o.flutuando && o.contem(px, py)) return o;
    }
    return null;
  }

  ligar() {
    const objs = this.objetos.filter((o) => !o.flutuando);
    for (const o of this.objetos) o.lados = { cima: [], baixo: [], esq: [], dir: [] };
    this.soldas = [];
    const fontes = objs.filter((o) => o.papel === 'fonte');
    const mods = objs.filter((o) => o.papel === 'mod');
    for (const s of fontes) {
      for (const m of mods) {
        const sx0 = Math.max(s.gx, m.gx), sx1 = Math.min(s.gx + s.w, m.gx + m.w);
        const sy0 = Math.max(s.gy, m.gy), sy1 = Math.min(s.gy + s.h, m.gy + m.h);
        let lado = null, x, y;
        if (sx1 > sx0 && m.gy + m.h === s.gy) { lado = 'cima'; x = (sx0 + sx1) / 2; y = s.gy; }
        else if (sx1 > sx0 && m.gy === s.gy + s.h) { lado = 'baixo'; x = (sx0 + sx1) / 2; y = m.gy; }
        else if (sy1 > sy0 && m.gx + m.w === s.gx) { lado = 'esq'; x = s.gx; y = (sy0 + sy1) / 2; }
        else if (sy1 > sy0 && m.gx === s.gx + s.w) { lado = 'dir'; x = m.gx; y = (sy0 + sy1) / 2; }
        if (lado) {
          s.lados[lado].push(m);
          this.soldas.push({ s, m, lado, x: x * C, y: y * C, pulso: 0, ultimo: m.valor() });
        }
      }
    }
  }

  // calcula os parâmetros de áudio de uma fonte a partir dos moduladores encostados
  parametros(s) {
    const media = (arr, f) => arr.reduce((a, m) => a + f(m), 0) / arr.length;
    const L = s.lados;
    return {
      volume: L.cima.length ? media(L.cima, (m) => m.valor()) : LADOS.cima.padrao,
      altura: L.baixo.length ? media(L.baixo, (m) => (m.constructor.bipolar ? (m.valor() - 0.5) * 2 * (m.alcance ?? 12) : m.valor() * (m.alcance ?? 12))) : 0,
      espaco: L.esq.length ? media(L.esq, (m) => m.valor()) : LADOS.esq.padrao,
      brilho: L.dir.length ? media(L.dir, (m) => m.valor()) : LADOS.dir.padrao,
    };
  }

  desenharFundo(g) {
    g.fillStyle = COR.nevoa;
    g.fillRect(-C, -C, (COLS + 2) * C, (ROWS + 2) * C);
    // cruzinhas da grade
    g.fillStyle = COR.nevoaEscura;
    for (let y = 0; y <= ROWS; y++) {
      for (let x = 0; x <= COLS; x++) {
        g.fillRect(x * C - 4, y * C - 0.75, 8, 1.5);
        g.fillRect(x * C - 0.75, y * C - 4, 1.5, 8);
      }
    }
  }

  // pegada: onde o objeto carregado vai cair
  desenharPegada(g, obj, gx, gy, ok) {
    g.save();
    g.strokeStyle = ok ? COR.grafite : COR.ferrugem;
    g.fillStyle = ok ? 'rgba(251,176,64,0.18)' : 'rgba(181,101,43,0.12)';
    g.setLineDash([6, 5]);
    g.lineWidth = 1.5;
    retArred(g, gx * C + 3, gy * C + 3, obj.w * C - 6, obj.h * C - 6, 8);
    g.fill();
    g.stroke();
    g.restore();
  }

  desenharSoldas(g, dt) {
    g.save();
    for (const sd of this.soldas) {
      const v = sd.m.valor();
      if (Math.abs(v - sd.ultimo) > 0.004) sd.pulso = 1;
      sd.ultimo = v;
      sd.pulso = Math.max(0, sd.pulso - dt * 1.5);
      const horizontal = sd.lado === 'cima' || sd.lado === 'baixo';
      const w = 66, h = 18;
      const x = sd.x - (horizontal ? w / 2 : w / 2);
      const y = sd.y - h / 2 - (horizontal ? 1.5 : 0);
      // a solda: uma plaquinha que atravessa a fresta
      g.fillStyle = COR.grafiteFundo;
      retArred(g, x + 2, y + 2, w, h, 9);
      g.fill();
      g.fillStyle = sd.pulso > 0.02 ? COR.ambarClaro : COR.nevoaClara;
      retArred(g, x, y, w, h, 9);
      g.fill();
      // barra de valor
      const bv = sd.lado === 'baixo' && sd.m.constructor.bipolar ? Math.abs(v - 0.5) * 2 : v;
      g.fillStyle = COR.ambar;
      retArred(g, x + 2, y + 2, Math.max(4, (w - 4) * limitar(bv)), h - 4, 7);
      g.fill();
      g.font = `600 11px ${FONTE}`;
      g.fillStyle = COR.grafite;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(LADOS[sd.lado].rotulo, x + w / 2, y + h / 2 + 0.5);
    }
    g.restore();
  }
}
