// Escalas e mapeamento de graus para MIDI.
// O original tinha só maior e menor (Project.swift, enum Mode) e base em C3 (MIDI 48).

export const NOMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

export const ESCALAS = {
  'maior': [0, 2, 4, 5, 7, 9, 11],
  'menor': [0, 2, 3, 5, 7, 8, 10],
  'dórica': [0, 2, 3, 5, 7, 9, 10],
  'mixolídia': [0, 2, 4, 5, 7, 9, 10],
  'pentatônica': [0, 2, 4, 7, 9],
  'menor pentatônica': [0, 3, 5, 7, 10],
  'tons inteiros': [0, 2, 4, 6, 8, 10],
};

export const BASE_MIDI = 48;

export const musica = {
  tonica: 0,
  modo: 'maior',
  bpm: 96,
};

// grau 0 é a tônica; graus além do tamanho da escala sobem de oitava
export function midiDoGrau(grau, oitava = 0) {
  const esc = ESCALAS[musica.modo] || ESCALAS.maior;
  const n = esc.length;
  const o = Math.floor(grau / n);
  const g = ((grau % n) + n) % n;
  return BASE_MIDI + musica.tonica + (o + oitava) * 12 + esc[g];
}

export function nomeDoMidi(m) {
  return NOMES[((m % 12) + 12) % 12];
}

export function hz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Semitons (a partir da tônica) de cada grau da escala dentro de uma oitava, incluindo a oitava
export function trastes() {
  const esc = ESCALAS[musica.modo] || ESCALAS.maior;
  return [...esc, 12];
}

// Relógio de tempos, comum a toda a bancada: a esteira e o laço entram no tempo forte por ele.
// O tempo vem de performance.now() em segundos. Mudar o andamento não faz o relógio pular.
const relogio = { ancora: 0, batidaAncora: 0 };

export function batidaEm(t) {
  return relogio.batidaAncora + (t - relogio.ancora) * musica.bpm / 60;
}

export function tempoDaBatida(b) {
  return relogio.ancora + (b - relogio.batidaAncora) * 60 / musica.bpm;
}

export function mudarAndamento(bpm, t = performance.now() / 1000) {
  relogio.batidaAncora = batidaEm(t);
  relogio.ancora = t;
  musica.bpm = bpm;
}

// tempos por compasso
export const COMPASSO = 4;
