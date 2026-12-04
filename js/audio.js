// Motor de áudio: Web Audio puro.
// Cada objeto que soa (fonte) ganha um Canal: filtro (brilho) -> ganho (volume) -> mestre,
// com um envio para o espaço (reverberação). A altura (pitch) é aplicada a cada voz viva.
// No original (ModulatedSampler.swift) a cadeia era a mesma ideia: Sampler -> EQ/Reverb -> mixer.

import { hz, NOMES } from './music.js';

export const TIMBRES = {
  tocada: 'tocada',
  sino: 'sino',
  corda: 'corda',
  sopro: 'sopro',
  pele: 'pele',
};

export const TIMBRE_DESCRICAO = {
  tocada: 'o sample original de 2014',
  sino: 'FM metálico',
  corda: 'corda dedilhada',
  sopro: 'sustenta enquanto segura',
  pele: 'percussão afinada',
};

const MAX_VOZES = 56;

class Canal {
  constructor(motor) {
    const ctx = motor.ctx;
    this.motor = motor;
    this.filtro = ctx.createBiquadFilter();
    this.filtro.type = 'lowpass';
    this.filtro.frequency.value = 12000;
    this.filtro.Q.value = 2.2;
    this.volume = ctx.createGain();
    this.volume.gain.value = 0.85;
    this.envio = ctx.createGain();
    this.envio.gain.value = 0.18;
    this.entrada = this.filtro;
    this.filtro.connect(this.volume);
    this.volume.connect(motor.soma);
    this.volume.connect(this.envio);
    this.envio.connect(motor.espaco);
    this.vozes = new Set();
    this.semitons = 0;
    this.nivel = 0; // envelope visual
  }

  ajustar({ volume, altura, espaco, brilho }) {
    const t = this.motor.ctx.currentTime;
    this.volume.gain.setTargetAtTime(volume * volume * 1.05, t, 0.025);
    this.envio.gain.setTargetAtTime(espaco * 0.95, t, 0.04);
    const corte = 140 * Math.pow(2, brilho * 7.1);
    this.filtro.frequency.setTargetAtTime(Math.min(corte, 19000), t, 0.03);
    if (Math.abs(altura - this.semitons) > 0.001) {
      this.semitons = altura;
      for (const v of this.vozes) v.desafinar(altura * 100);
    }
  }

  desligar() {
    for (const v of this.vozes) v.parar(0.05);
    try { this.volume.disconnect(); this.envio.disconnect(); } catch { /* já desligado */ }
  }
}

export class Motor {
  constructor() {
    this.ctx = null;
    this.amostras = new Map(); // midi -> AudioBuffer
    this.vozes = [];
    this.pronto = false;
    this.ouvintes = new Set();
  }

  iniciar() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    this.ctx = ctx;

    this.soma = ctx.createGain();
    this.soma.gain.value = 0.55;

    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -16;
    this.compressor.knee.value = 10;
    this.compressor.ratio.value = 5;
    this.compressor.attack.value = 0.004;
    this.compressor.release.value = 0.2;

    this.mestre = ctx.createGain();
    this.mestre.gain.value = 0.95;

    this.espaco = ctx.createConvolver();
    this.espaco.buffer = this.respostaImpulso(3.4);
    const retorno = ctx.createGain();
    retorno.gain.value = 0.7;
    this.espaco.connect(retorno);
    retorno.connect(this.compressor);

    this.soma.connect(this.compressor);
    this.compressor.connect(this.mestre);
    this.mestre.connect(ctx.destination);

    this.analisador = ctx.createAnalyser();
    this.analisador.fftSize = 1024;
    this.mestre.connect(this.analisador);
    this.dadosNivel = new Float32Array(this.analisador.fftSize);

    this.ruido = this.criarRuido(1.5);
    this.carregarAmostras();
    this.pronto = true;
    for (const f of this.ouvintes) f();
  }

  aoIniciar(f) { this.ouvintes.add(f); }

  nivel() {
    if (!this.analisador) return 0;
    this.analisador.getFloatTimeDomainData(this.dadosNivel);
    let s = 0;
    for (let i = 0; i < this.dadosNivel.length; i += 4) s += this.dadosNivel[i] * this.dadosNivel[i];
    return Math.sqrt(s / (this.dadosNivel.length / 4));
  }

  respostaImpulso(seg) {
    const ctx = this.ctx;
    const n = Math.floor(ctx.sampleRate * seg);
    const buf = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < n; i++) {
        const x = i / n;
        // pré-atraso curto e cauda que escurece
        const env = i < 600 ? i / 600 : Math.pow(1 - x, 3.2);
        d[i] = (Math.random() * 2 - 1) * env * (0.6 + 0.4 * Math.random());
      }
      // escurece a cauda com um filtro de um polo
      let y = 0;
      for (let i = 0; i < n; i++) {
        const k = 0.55 + 0.4 * (i / n);
        y = y * k + d[i] * (1 - k);
        d[i] = y * 2.2;
      }
    }
    return buf;
  }

  criarRuido(seg) {
    const n = Math.floor(this.ctx.sampleRate * seg);
    const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  async carregarAmostras() {
    const tarefas = [];
    for (let oit = 3; oit <= 4; oit++) {
      for (let i = 0; i < 12; i++) {
        const nome = NOMES[i].replace('♯', 's') + oit;
        const midi = 12 * (oit + 1) + i;
        tarefas.push(
          fetch(`assets/sounds/${nome}.mp3`)
            .then((r) => r.arrayBuffer())
            .then((ab) => this.ctx.decodeAudioData(ab))
            .then((buf) => this.amostras.set(midi, buf))
            .catch(() => {}),
        );
      }
    }
    await Promise.all(tarefas);
  }

  criarCanal() {
    return new Canal(this);
  }

  // Toca uma nota. Retorna uma voz com parar() e desafinar().
  // opcoes: { vel (0..1), dur (s, opcional), taxa (fator de taxa extra) }
  tocar(canal, timbre, midi, opcoes = {}) {
    if (!this.ctx || !canal) return null;
    const vel = Math.max(0.05, Math.min(1, opcoes.vel ?? 0.85));
    let voz;
    switch (timbre) {
      case 'sino': voz = this.vozSino(canal, midi, vel); break;
      case 'corda': voz = this.vozCorda(canal, midi, vel, opcoes); break;
      case 'sopro': voz = this.vozSopro(canal, midi, vel); break;
      case 'pele': voz = this.vozPele(canal, midi, vel); break;
      default: voz = this.vozAmostra(canal, midi, vel); break;
    }
    if (!voz) return null;
    voz.canal = canal;
    voz.desafinar(canal.semitons * 100, true);
    canal.vozes.add(voz);
    canal.nivel = Math.max(canal.nivel, vel);
    this.vozes.push(voz);
    if (this.vozes.length > MAX_VOZES) {
      const velha = this.vozes.shift();
      velha.parar(0.04);
    }
    if (opcoes.dur) voz.parar(undefined, this.ctx.currentTime + opcoes.dur);
    return voz;
  }

  // Envolve nós de uma voz num objeto comum
  montarVoz(canal, saida, fontes, params, liberacao, aoFim) {
    const motor = this;
    let encerrada = false;
    const voz = {
      parar(rel = liberacao, quando) {
        if (encerrada) return;
        const t = Math.max(motor.ctx.currentTime, quando ?? 0);
        saida.gain.cancelScheduledValues(t);
        saida.gain.setValueAtTime(saida.gain.value, t);
        saida.gain.setTargetAtTime(0, t, rel / 4);
        for (const f of fontes) {
          try { f.stop(t + rel + 0.1); } catch { /* já parada */ }
        }
        if (quando === undefined) encerrada = true;
      },
      desafinar(cents, imediato = false) {
        const t = motor.ctx.currentTime;
        for (const p of params) {
          if (imediato) p.setValueAtTime(cents, t);
          else p.setTargetAtTime(cents, t, 0.018);
        }
      },
      taxa(fator) {
        for (const f of fontes) {
          if (f.playbackRate) f.playbackRate.setTargetAtTime(f._taxaBase * fator, motor.ctx.currentTime, 0.02);
        }
      },
    };
    fontes[0].onended = () => {
      encerrada = true;
      canal.vozes.delete(voz);
      const i = motor.vozes.indexOf(voz);
      if (i >= 0) motor.vozes.splice(i, 1);
      try { saida.disconnect(); } catch { /* ok */ }
      aoFim?.();
    };
    return voz;
  }

  vozAmostra(canal, midi, vel) {
    const ctx = this.ctx;
    if (this.amostras.size === 0) return this.vozSino(canal, midi, vel);
    // amostra mais próxima
    let melhor = null, dist = 99;
    for (const m of this.amostras.keys()) {
      const d = Math.abs(m - midi);
      if (d < dist) { dist = d; melhor = m; }
    }
    const src = ctx.createBufferSource();
    src.buffer = this.amostras.get(melhor);
    src._taxaBase = Math.pow(2, (midi - melhor) / 12);
    src.playbackRate.value = src._taxaBase;
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vel * 1.8, t + 0.006);
    src.connect(g).connect(canal.entrada);
    src.start(t);
    return this.montarVoz(canal, g, [src], [src.detune], 0.45);
  }

  vozSino(canal, midi, vel) {
    const ctx = this.ctx;
    const f = hz(midi);
    const t = ctx.currentTime;
    const car = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const indice = ctx.createGain();
    car.frequency.value = f;
    mod.frequency.value = f * 3.502;
    indice.gain.setValueAtTime(f * (2.2 + vel * 3), t);
    indice.gain.exponentialRampToValueAtTime(f * 0.15, t + 1.6);
    mod.connect(indice).connect(car.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vel * 0.36, t + 0.003);
    g.gain.setTargetAtTime(0, t + 0.01, 1.1);
    car.connect(g).connect(canal.entrada);
    car.start(t); mod.start(t);
    car.stop(t + 6); mod.stop(t + 6);
    return this.montarVoz(canal, g, [car, mod], [car.detune, mod.detune], 0.6);
  }

  // Karplus-Strong calculado na hora, tocado como buffer: permite dobrar a altura pela taxa
  vozCorda(canal, midi, vel, opcoes = {}) {
    const ctx = this.ctx;
    const sr = ctx.sampleRate;
    const f = hz(midi);
    const N = Math.max(2, Math.floor(sr / f));
    const dur = opcoes.aco ? 5.5 : 3.6;
    const n = Math.floor(sr * dur);
    const buf = ctx.createBuffer(1, n, sr);
    const d = buf.getChannelData(0);
    const linha = new Float32Array(N);
    // excitação: ruído suavizado conforme a força do dedilhado
    let y = 0;
    const suave = 0.75 - vel * 0.55;
    for (let i = 0; i < N; i++) {
      y = y * suave + (Math.random() * 2 - 1) * (1 - suave);
      linha[i] = y;
    }
    const perda = opcoes.aco ? 0.9985 : 0.9955;
    const mistura = opcoes.aco ? 0.42 : 0.5;
    let p = 0;
    for (let i = 0; i < n; i++) {
      const atual = linha[p];
      const prox = linha[(p + 1) % N];
      const novo = perda * ((1 - mistura) * atual + mistura * prox);
      d[i] = atual;
      linha[p] = novo;
      p = (p + 1) % N;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f0 = sr / (N + mistura);
    src._taxaBase = f / f0;
    src.playbackRate.value = src._taxaBase * (opcoes.taxa ?? 1);
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(vel * 1.1, t);
    src.connect(g).connect(canal.entrada);
    src.start(t);
    return this.montarVoz(canal, g, [src], [src.detune], 0.12);
  }

  vozSopro(canal, midi, vel) {
    const ctx = this.ctx;
    const f = hz(midi);
    const t = ctx.currentTime;
    const a = ctx.createOscillator();
    const b = ctx.createOscillator();
    const sub = ctx.createOscillator();
    a.type = 'sawtooth'; b.type = 'sawtooth'; sub.type = 'triangle';
    a.frequency.value = f; b.frequency.value = f; sub.frequency.value = f / 2;
    a.detune.value = 0; b.detune.value = 0;
    const filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass';
    filtro.Q.value = 1.4;
    filtro.frequency.setValueAtTime(f * 1.2, t);
    filtro.frequency.linearRampToValueAtTime(f * (3 + vel * 5), t + 0.35);
    const mix = ctx.createGain();
    mix.gain.value = 0.22;
    const subG = ctx.createGain();
    subG.gain.value = 0.35;
    a.connect(mix); b.connect(mix); sub.connect(subG).connect(mix);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vel * 1.35, t + 0.18);
    mix.connect(filtro).connect(g).connect(canal.entrada);
    a.start(t); b.start(t); sub.start(t);
    // desafinação fixa entre os dois serrotes é somada ao pitch-bend pelo parâmetro detune
    const voz = this.montarVoz(canal, g, [a, b, sub], [], 0.9);
    voz.desafinar = (cents, imediato) => {
      const tt = ctx.currentTime;
      const alvo = [[a.detune, cents + 7], [b.detune, cents - 7], [sub.detune, cents]];
      for (const [p, v] of alvo) {
        if (imediato) p.setValueAtTime(v, tt); else p.setTargetAtTime(v, tt, 0.018);
      }
    };
    return voz;
  }

  vozPele(canal, midi, vel) {
    const ctx = this.ctx;
    const f = hz(midi);
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(f * 2.6, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.045);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vel * 0.5, t + 0.002);
    g.gain.setTargetAtTime(0, t + 0.004, 0.11 + 0.08 * (1 - f / 1000));
    // estalo de ruído
    const r = ctx.createBufferSource();
    r.buffer = this.ruido;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = Math.min(9000, f * 4);
    bp.Q.value = 1.2;
    const rg = ctx.createGain();
    rg.gain.setValueAtTime(vel * 0.26, t);
    rg.gain.setTargetAtTime(0, t, 0.018);
    r.connect(bp).connect(rg).connect(g);
    o.connect(g).connect(canal.entrada);
    o.start(t); r.start(t);
    o.stop(t + 1.6); r.stop(t + 0.3);
    return this.montarVoz(canal, g, [o, r], [o.detune], 0.08);
  }

  // ---------- gravação ----------

  iniciarGravacao() {
    if (!this.ctx) return false;
    if (!this.destinoGravacao) {
      this.destinoGravacao = this.ctx.createMediaStreamDestination();
      this.mestre.connect(this.destinoGravacao);
    }
    const tipos = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
    const tipo = tipos.find((t) => window.MediaRecorder?.isTypeSupported?.(t)) || '';
    try {
      this.gravador = new MediaRecorder(this.destinoGravacao.stream, tipo ? { mimeType: tipo, audioBitsPerSecond: 192000 } : undefined);
    } catch {
      return false;
    }
    this.pedacos = [];
    this.gravador.ondataavailable = (e) => { if (e.data.size) this.pedacos.push(e.data); };
    this.gravador.start(250);
    return true;
  }

  pararGravacao() {
    return new Promise((resolve) => {
      if (!this.gravador) return resolve(null);
      this.gravador.onstop = () => {
        const tipo = this.gravador.mimeType || 'audio/webm';
        resolve(new Blob(this.pedacos, { type: tipo }));
        this.gravador = null;
      };
      this.gravador.stop();
    });
  }
}

export const motor = new Motor();
