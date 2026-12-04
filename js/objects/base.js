// Base de todo objeto da bancada.
// Papel 'fonte': produz notas e tem um Canal de áudio.
// Papel 'mod' (modulador): produz um valor 0..1 que altera as fontes encostadas nele.
// Como no PlayScene.swift original, quem decide o efeito é o lado em que o modulador encosta na fonte:
// em cima = volume, embaixo = altura, à esquerda = espaço, à direita = brilho.

import { bloco, COR } from '../draw.js';

export const C = 80; // tamanho da célula em pixels lógicos
export const COLS = 16;
export const ROWS = 9;
export const PROF = 7; // profundidade da extrusão
export const INSET = 5;

let contador = 0;
export function novoId() {
  contador++;
  return Date.now().toString(36).slice(-4) + contador.toString(36) + Math.random().toString(36).slice(2, 5);
}

export class Objeto {
  static tipo = 'objeto';
  static w = 1;
  static h = 1;
  static papel = 'mod';
  static nome = 'objeto';
  static dica = '';
  static bipolar = false;

  constructor(d = {}) {
    this.id = d.id || novoId();
    this.gx = d.gx ?? 0;
    this.gy = d.gy ?? 0;
    this.aperto = 0;
    this.levantado = 0;
    this.flutuando = null; // {x, y} em pixels quando sendo carregado
    this.lados = { cima: [], baixo: [], esq: [], dir: [] };
    this.canal = null;
  }

  get w() { return this.constructor.w; }
  get h() { return this.constructor.h; }
  get W() { return this.constructor.w * C; }
  get H() { return this.constructor.h * C; }
  get papel() { return this.constructor.papel; }
  get x() { return this.flutuando ? this.flutuando.x : this.gx * C; }
  get y() { return this.flutuando ? this.flutuando.y : this.gy * C; }

  // retângulo da face
  get fx() { return INSET; }
  get fy() { return INSET; }
  get fw() { return this.W - INSET - PROF - 2; }
  get fh() { return this.H - INSET - PROF - 2; }

  valor() { return 0; }

  contem(px, py) {
    return px >= this.x && py >= this.y && px < this.x + this.W && py < this.y + this.H;
  }

  // a alça de transporte: o cubinho no canto superior esquerdo
  naAlca(px, py) {
    const dx = px - (this.x + 6), dy = py - (this.y + 6);
    return dx * dx + dy * dy < 17 * 17;
  }

  baixo() {}
  mover() {}
  cima() {}
  atualizar() {}
  desenhar() {}

  desenharCorpo(g, face, aperto = 0) {
    const prof = PROF + this.levantado * 9;
    const sobe = -this.levantado * 4;
    return bloco(g, this.fx + sobe, this.fy + sobe, this.fw, this.fh, { face, prof, aperto, raio: 7 });
  }

  desenharAlca(g) {
    const cor = this.papel === 'fonte' ? COR.ferrugem : COR.salmao;
    const s = -this.levantado * 4;
    bloco(g, -1 + s, -1 + s, 13, 13, { face: cor, prof: 3, raio: 2.5 });
  }

  serializar() {
    return { tipo: this.constructor.tipo, id: this.id, gx: this.gx, gy: this.gy, ...this.dados() };
  }
  dados() { return {}; }

  // estado dinâmico para as cenas (os 4 slots do SavedStateManager original)
  estado() { return null; }
  restaurar() {}

  opcoes() { return []; }

  soltar() {
    if (this.canal) { this.canal.desligar(); this.canal = null; }
  }
}
