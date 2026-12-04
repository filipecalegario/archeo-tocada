// Desenho: tudo é feito à mão no canvas, nenhuma imagem.
// A assinatura visual é a extrusão diagonal do logo TOCADA de 2014:
// cada objeto é um bloco com uma sombra sólida grafite para baixo e à direita.
// Apertar um objeto o afunda na própria sombra; levantar um objeto alonga a sombra.

export const COR = {
  nevoa: '#E4E6E7',
  nevoaClara: '#F2F3F3',
  nevoaEscura: '#CDD1D3',
  grafite: '#3D3B3C',
  grafiteFundo: '#2E2C2D',
  grafiteClaro: '#5A5758',
  ambar: '#FBB040',
  ambarClaro: '#FFD48A',
  ferrugem: '#B5652B',
  oliva: '#A68F2E',
  salmao: '#F6A07E',
};

export const CUBOS = [COR.ambar, COR.ferrugem, COR.oliva, COR.salmao];

export const FONTE_TITULO = '"Big Shoulders Display", "Arial Narrow", sans-serif';
export const FONTE = '"Recursive", system-ui, sans-serif';

export function retArred(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// Bloco extrudado. aperto: 0 (em repouso) .. 1 (afundado). prof: profundidade da extrusão.
export function bloco(g, x, y, w, h, { face, lateral = COR.grafite, prof = 7, aperto = 0, raio = 6, contorno = null } = {}) {
  const d = prof;
  // extrusão: forma sólida do retângulo deslocado + paralelogramos de ligação
  g.fillStyle = lateral;
  g.beginPath();
  g.moveTo(x + raio, y);
  g.lineTo(x + w - raio * 0.3, y);
  g.lineTo(x + w + d, y + d);
  g.lineTo(x + w + d, y + h + d - raio);
  g.quadraticCurveTo(x + w + d, y + h + d, x + w + d - raio, y + h + d);
  g.lineTo(x + d, y + h + d);
  g.lineTo(x, y + h - raio * 0.3);
  g.closePath();
  g.fill();
  const o = d * aperto;
  retArred(g, x + o, y + o, w, h, raio);
  g.fillStyle = face;
  g.fill();
  if (contorno) {
    g.strokeStyle = contorno;
    g.lineWidth = 1.5;
    g.stroke();
  }
  return o;
}

export function texto(g, t, x, y, { tam = 14, peso = 500, cor = COR.grafite, fonte = FONTE, alinh = 'center', base = 'middle' } = {}) {
  g.font = `${peso} ${tam}px ${fonte}`;
  g.fillStyle = cor;
  g.textAlign = alinh;
  g.textBaseline = base;
  g.fillText(t, x, y);
}

// Texto manuscrito (eixo casual da Recursive), como as anotações do tutorial original
export function anotacao(g, t, x, y, { tam = 15, cor = COR.grafite, alinh = 'left', base = 'middle' } = {}) {
  // o canvas não acessa o eixo casual da Recursive; o oblíquo (eixo slnt) faz o papel da letra à mão
  g.save();
  g.font = `oblique 500 ${tam}px ${FONTE}`;
  g.fillStyle = cor;
  g.textAlign = alinh;
  g.textBaseline = base;
  g.fillText(t, x, y);
  g.restore();
}

// Seta tremida desenhada à mão
export function setaMao(g, x1, y1, x2, y2, { cor = COR.grafite, curva = 0.25, semente = 1 } = {}) {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  const dx = x2 - x1, dy = y2 - y1;
  const cx = mx - dy * curva, cy = my + dx * curva;
  g.save();
  g.strokeStyle = cor;
  g.lineWidth = 2;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(x1, y1);
  const passos = 18;
  let px = x1, py = y1;
  for (let i = 1; i <= passos; i++) {
    const t = i / passos;
    const bx = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * cx + t * t * x2;
    const by = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * cy + t * t * y2;
    const tremor = Math.sin(i * 2.3 + semente) * 0.8;
    g.lineTo(bx + tremor, by - tremor);
    if (i === passos - 2) { px = bx; py = by; }
  }
  g.stroke();
  const ang = Math.atan2(y2 - py, x2 - px);
  g.beginPath();
  g.moveTo(x2 - Math.cos(ang - 0.5) * 9, y2 - Math.sin(ang - 0.5) * 9);
  g.lineTo(x2, y2);
  g.lineTo(x2 - Math.cos(ang + 0.5) * 9, y2 - Math.sin(ang + 0.5) * 9);
  g.stroke();
  g.restore();
}

export function misturar(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ra = pa >> 16, ga = (pa >> 8) & 255, ba = pa & 255;
  const rb = pb >> 16, gb = (pb >> 8) & 255, bb = pb & 255;
  const r = Math.round(ra + (rb - ra) * t), gg = Math.round(ga + (gb - ga) * t), bl = Math.round(ba + (bb - ba) * t);
  return `rgb(${r},${gg},${bl})`;
}

export function limitar(v, a = 0, b = 1) {
  return v < a ? a : v > b ? b : v;
}
