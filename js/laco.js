// Laço de gestos. Objetos.pdf: "a diferença é que dá pra fazer loops com eles!"
// Grava cada toque feito nos objetos (baixo, mover, cima) e repete em laço com dedos-fantasma.
// O laço se ancora no tempo mais próximo do primeiro toque e dura um número inteiro de compassos,
// então ele fica alinhado com a esteira e com o relógio da bancada.

import { musica, batidaEm, tempoDaBatida, COMPASSO } from './music.js';

export class Laco {
  constructor() {
    this.estado = 'vazio'; // vazio | armado | gravando | tocando
    this.eventos = [];
    this.dur = 0;
    this.inicio = 0;
    this.tAnt = 0;
    this.abertos = new Map(); // pid -> {id, lx, ly}
    this.fantasmas = new Map(); // pid fantasma -> {id, lx, ly, vivo}
    this.tempos = 0;
    this.compassos = 0;
  }

  armar() {
    this.eventos = [];
    this.abertos.clear();
    this.estado = 'armado';
  }

  registrar(tipo, obj, lx, ly, pid, agora) {
    if (typeof pid === 'string') return; // fantasmas não se gravam
    if (this.estado === 'armado' && tipo === 'baixo') {
      this.estado = 'gravando';
      // o tempo forte mais próximo vira o começo do laço (um toque adiantado fica como anacruse)
      this.inicio = tempoDaBatida(Math.round(batidaEm(agora)));
    }
    if (this.estado !== 'gravando') return;
    this.eventos.push({ t: agora - this.inicio, tipo, id: obj.id, lx, ly, pid });
    if (tipo === 'cima') this.abertos.delete(pid);
    else this.abertos.set(pid, { id: obj.id, lx, ly });
  }

  fechar(agora) {
    if (this.estado === 'armado') { this.estado = 'vazio'; return; }
    if (this.estado !== 'gravando') return;
    const bruto = agora - this.inicio;
    const tempo = 60 / musica.bpm;
    this.compassos = Math.max(1, Math.round(bruto / (tempo * COMPASSO)));
    this.tempos = this.compassos * COMPASSO;
    this.dur = this.tempos * tempo;
    // dedos que ainda estavam encostados ganham um "cima" no fim do laço
    for (const [pid, a] of this.abertos) {
      this.eventos.push({ t: Math.min(bruto, this.dur) - 0.002, tipo: 'cima', id: a.id, lx: a.lx, ly: a.ly, pid });
    }
    this.abertos.clear();
    // o que caiu antes do tempo forte ou depois do fim dá a volta no laço
    for (const e of this.eventos) e.t = ((e.t % this.dur) + this.dur) % this.dur;
    this.eventos.sort((a, b) => a.t - b.t);
    if (!this.eventos.length) { this.estado = 'vazio'; return; }
    this.estado = 'tocando';
    // continua na mesma grade em que foi gravado, sem repetir o que acabou de ser tocado
    this.tAnt = this.faseEm(agora);
  }

  limpar(despachar) {
    for (const [pid, f] of this.fantasmas) {
      if (f.vivo) despachar({ tipo: 'cima', id: f.id, lx: f.lx, ly: f.ly, pid: pid.slice(1) });
    }
    this.fantasmas.clear();
    this.eventos = [];
    this.estado = 'vazio';
  }

  atualizar(agora, despachar) {
    if (this.estado !== 'tocando' || this.dur <= 0) return;
    const t = this.faseEm(agora);
    const disparar = (a, b) => {
      for (const e of this.eventos) if (e.t > a && e.t <= b) despachar(e);
    };
    if (t < this.tAnt) { disparar(this.tAnt, this.dur); disparar(-1, t); }
    else disparar(this.tAnt, t);
    this.tAnt = t;
  }

  // progresso 0..1 da volta atual (para desenhar)
  // segundos dentro da volta (o começo pode estar meio tempo no futuro, por isso o duplo módulo)
  faseEm(agora) { return (((agora - this.inicio) % this.dur) + this.dur) % this.dur; }

  fase(agora) {
    if (this.estado !== 'tocando') return 0;
    return this.faseEm(agora) / this.dur;
  }
}
