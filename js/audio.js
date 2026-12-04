// Audio engine: plain Web Audio.
// Every source gets a Channel: filter (brightness) -> gain (volume) -> master,
// with a send to the space (reverb). Pitch is applied to every live voice.
// In the original (ModulatedSampler.swift) the chain was the same idea: Sampler -> EQ/Reverb -> mixer.

import { hz, NOTE_NAMES } from './music.js';

export const TIMBRES = ['tocada', 'bell', 'pluck', 'wind', 'drum'];

// Visible labels, still in Portuguese until the interface is translated.
export const TIMBRE_LABEL = {
  tocada: 'tocada',
  bell: 'sino',
  pluck: 'corda',
  wind: 'sopro',
  drum: 'pele',
};

export const TIMBRE_DESCRIPTION = {
  tocada: 'o sample original de 2014',
  bell: 'FM metálico',
  pluck: 'corda dedilhada',
  wind: 'sustenta enquanto segura',
  drum: 'percussão afinada',
};

const MAX_VOICES = 56;

class Channel {
  constructor(engine) {
    const ctx = engine.ctx;
    this.engine = engine;
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 12000;
    this.filter.Q.value = 2.2;
    this.volume = ctx.createGain();
    this.volume.gain.value = 0.85;
    this.send = ctx.createGain();
    this.send.gain.value = 0.18;
    this.input = this.filter;
    this.filter.connect(this.volume);
    this.volume.connect(engine.bus);
    this.volume.connect(this.send);
    this.send.connect(engine.space);
    this.voices = new Set();
    this.semitones = 0;
    this.level = 0; // visual envelope
  }

  adjust({ volume, pitch, space, brightness }) {
    const t = this.engine.ctx.currentTime;
    this.volume.gain.setTargetAtTime(volume * volume * 1.05, t, 0.025);
    this.send.gain.setTargetAtTime(space * 0.95, t, 0.04);
    const cutoff = 140 * Math.pow(2, brightness * 7.1);
    this.filter.frequency.setTargetAtTime(Math.min(cutoff, 19000), t, 0.03);
    if (Math.abs(pitch - this.semitones) > 0.001) {
      this.semitones = pitch;
      for (const v of this.voices) v.detune(pitch * 100);
    }
  }

  disconnect() {
    for (const v of this.voices) v.stop(0.05);
    try { this.volume.disconnect(); this.send.disconnect(); } catch { /* already disconnected */ }
  }
}

export class Engine {
  constructor() {
    this.ctx = null;
    this.samples = new Map(); // midi -> AudioBuffer
    this.voices = [];
    this.ready = false;
    this.listeners = new Set();
  }

  start() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    this.ctx = ctx;

    this.bus = ctx.createGain();
    this.bus.gain.value = 0.55;

    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -16;
    this.compressor.knee.value = 10;
    this.compressor.ratio.value = 5;
    this.compressor.attack.value = 0.004;
    this.compressor.release.value = 0.2;

    this.master = ctx.createGain();
    this.master.gain.value = 0.95;

    this.space = ctx.createConvolver();
    this.space.buffer = this.impulseResponse(3.4);
    const ret = ctx.createGain();
    ret.gain.value = 0.7;
    this.space.connect(ret);
    ret.connect(this.compressor);

    this.bus.connect(this.compressor);
    this.compressor.connect(this.master);
    this.master.connect(ctx.destination);

    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.master.connect(this.analyser);
    this.levelData = new Float32Array(this.analyser.fftSize);

    this.noise = this.createNoise(1.5);
    this.loadSamples();
    this.ready = true;
    for (const f of this.listeners) f();
  }

  onStart(f) { this.listeners.add(f); }

  level() {
    if (!this.analyser) return 0;
    this.analyser.getFloatTimeDomainData(this.levelData);
    let s = 0;
    for (let i = 0; i < this.levelData.length; i += 4) s += this.levelData[i] * this.levelData[i];
    return Math.sqrt(s / (this.levelData.length / 4));
  }

  impulseResponse(seconds) {
    const ctx = this.ctx;
    const n = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < n; i++) {
        const x = i / n;
        // short pre delay and a tail that darkens
        const env = i < 600 ? i / 600 : Math.pow(1 - x, 3.2);
        d[i] = (Math.random() * 2 - 1) * env * (0.6 + 0.4 * Math.random());
      }
      // darken the tail with a one pole filter
      let y = 0;
      for (let i = 0; i < n; i++) {
        const k = 0.55 + 0.4 * (i / n);
        y = y * k + d[i] * (1 - k);
        d[i] = y * 2.2;
      }
    }
    return buf;
  }

  createNoise(seconds) {
    const n = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  async loadSamples() {
    const jobs = [];
    for (let oct = 3; oct <= 4; oct++) {
      for (let i = 0; i < 12; i++) {
        const name = NOTE_NAMES[i].replace('♯', 's') + oct;
        const midi = 12 * (oct + 1) + i;
        jobs.push(
          fetch(`assets/sounds/${name}.mp3`)
            .then((r) => r.arrayBuffer())
            .then((ab) => this.ctx.decodeAudioData(ab))
            .then((buf) => this.samples.set(midi, buf))
            .catch(() => {}),
        );
      }
    }
    await Promise.all(jobs);
  }

  createChannel() {
    return new Channel(this);
  }

  // Plays a note. Returns a voice with stop(), detune() and rate().
  // options: { vel (0..1), dur (seconds, optional), steel (string material), rate (extra playback rate factor) }
  play(channel, timbre, midi, options = {}) {
    if (!this.ctx || !channel) return null;
    const vel = Math.max(0.05, Math.min(1, options.vel ?? 0.85));
    let voice;
    switch (timbre) {
      case 'bell': voice = this.bellVoice(channel, midi, vel); break;
      case 'pluck': voice = this.pluckVoice(channel, midi, vel, options); break;
      case 'wind': voice = this.windVoice(channel, midi, vel); break;
      case 'drum': voice = this.drumVoice(channel, midi, vel); break;
      default: voice = this.sampleVoice(channel, midi, vel); break;
    }
    if (!voice) return null;
    voice.channel = channel;
    voice.detune(channel.semitones * 100, true);
    channel.voices.add(voice);
    channel.level = Math.max(channel.level, vel);
    this.voices.push(voice);
    if (this.voices.length > MAX_VOICES) {
      const oldest = this.voices.shift();
      oldest.stop(0.04);
    }
    if (options.dur) voice.stop(undefined, this.ctx.currentTime + options.dur);
    return voice;
  }

  // Wraps the nodes of a voice in a common object
  buildVoice(channel, output, sources, params, release, onEnd) {
    const engine = this;
    let ended = false;
    const voice = {
      stop(rel = release, when) {
        if (ended) return;
        const t = Math.max(engine.ctx.currentTime, when ?? 0);
        output.gain.cancelScheduledValues(t);
        output.gain.setValueAtTime(output.gain.value, t);
        output.gain.setTargetAtTime(0, t, rel / 4);
        for (const s of sources) {
          try { s.stop(t + rel + 0.1); } catch { /* already stopped */ }
        }
        if (when === undefined) ended = true;
      },
      detune(cents, immediate = false) {
        const t = engine.ctx.currentTime;
        for (const p of params) {
          if (immediate) p.setValueAtTime(cents, t);
          else p.setTargetAtTime(cents, t, 0.018);
        }
      },
      rate(factor) {
        for (const s of sources) {
          if (s.playbackRate) s.playbackRate.setTargetAtTime(s._baseRate * factor, engine.ctx.currentTime, 0.02);
        }
      },
    };
    sources[0].onended = () => {
      ended = true;
      channel.voices.delete(voice);
      const i = engine.voices.indexOf(voice);
      if (i >= 0) engine.voices.splice(i, 1);
      try { output.disconnect(); } catch { /* ok */ }
      onEnd?.();
    };
    return voice;
  }

  sampleVoice(channel, midi, vel) {
    const ctx = this.ctx;
    if (this.samples.size === 0) return this.bellVoice(channel, midi, vel);
    // nearest sample
    let best = null, dist = 99;
    for (const m of this.samples.keys()) {
      const d = Math.abs(m - midi);
      if (d < dist) { dist = d; best = m; }
    }
    const src = ctx.createBufferSource();
    src.buffer = this.samples.get(best);
    src._baseRate = Math.pow(2, (midi - best) / 12);
    src.playbackRate.value = src._baseRate;
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vel * 1.8, t + 0.006);
    src.connect(g).connect(channel.input);
    src.start(t);
    return this.buildVoice(channel, g, [src], [src.detune], 0.45);
  }

  bellVoice(channel, midi, vel) {
    const ctx = this.ctx;
    const f = hz(midi);
    const t = ctx.currentTime;
    const car = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const index = ctx.createGain();
    car.frequency.value = f;
    mod.frequency.value = f * 3.502;
    index.gain.setValueAtTime(f * (2.2 + vel * 3), t);
    index.gain.exponentialRampToValueAtTime(f * 0.15, t + 1.6);
    mod.connect(index).connect(car.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vel * 0.36, t + 0.003);
    g.gain.setTargetAtTime(0, t + 0.01, 1.1);
    car.connect(g).connect(channel.input);
    car.start(t); mod.start(t);
    car.stop(t + 6); mod.stop(t + 6);
    return this.buildVoice(channel, g, [car, mod], [car.detune, mod.detune], 0.6);
  }

  // Karplus-Strong computed on the spot and played as a buffer, so pitch can be bent through the rate
  pluckVoice(channel, midi, vel, options = {}) {
    const ctx = this.ctx;
    const sr = ctx.sampleRate;
    const f = hz(midi);
    const N = Math.max(2, Math.floor(sr / f));
    const dur = options.steel ? 5.5 : 3.6;
    const n = Math.floor(sr * dur);
    const buf = ctx.createBuffer(1, n, sr);
    const d = buf.getChannelData(0);
    const line = new Float32Array(N);
    // excitation: noise smoothed according to how hard the string is plucked
    let y = 0;
    const smooth = 0.75 - vel * 0.55;
    for (let i = 0; i < N; i++) {
      y = y * smooth + (Math.random() * 2 - 1) * (1 - smooth);
      line[i] = y;
    }
    const loss = options.steel ? 0.9985 : 0.9955;
    const blend = options.steel ? 0.42 : 0.5;
    let p = 0;
    for (let i = 0; i < n; i++) {
      const cur = line[p];
      const next = line[(p + 1) % N];
      const fresh = loss * ((1 - blend) * cur + blend * next);
      d[i] = cur;
      line[p] = fresh;
      p = (p + 1) % N;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f0 = sr / (N + blend);
    src._baseRate = f / f0;
    src.playbackRate.value = src._baseRate * (options.rate ?? 1);
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(vel * 1.1, t);
    src.connect(g).connect(channel.input);
    src.start(t);
    return this.buildVoice(channel, g, [src], [src.detune], 0.12);
  }

  windVoice(channel, midi, vel) {
    const ctx = this.ctx;
    const f = hz(midi);
    const t = ctx.currentTime;
    const a = ctx.createOscillator();
    const b = ctx.createOscillator();
    const sub = ctx.createOscillator();
    a.type = 'sawtooth'; b.type = 'sawtooth'; sub.type = 'triangle';
    a.frequency.value = f; b.frequency.value = f; sub.frequency.value = f / 2;
    a.detune.value = 0; b.detune.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 1.4;
    filter.frequency.setValueAtTime(f * 1.2, t);
    filter.frequency.linearRampToValueAtTime(f * (3 + vel * 5), t + 0.35);
    const sum = ctx.createGain();
    sum.gain.value = 0.22;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.35;
    a.connect(sum); b.connect(sum); sub.connect(subGain).connect(sum);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vel * 1.35, t + 0.18);
    sum.connect(filter).connect(g).connect(channel.input);
    a.start(t); b.start(t); sub.start(t);
    // the fixed detune between the two sawtooths is added to the pitch bend through the detune param
    const voice = this.buildVoice(channel, g, [a, b, sub], [], 0.9);
    voice.detune = (cents, immediate) => {
      const tt = ctx.currentTime;
      const targets = [[a.detune, cents + 7], [b.detune, cents - 7], [sub.detune, cents]];
      for (const [p, v] of targets) {
        if (immediate) p.setValueAtTime(v, tt); else p.setTargetAtTime(v, tt, 0.018);
      }
    };
    return voice;
  }

  drumVoice(channel, midi, vel) {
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
    // noise click
    const r = ctx.createBufferSource();
    r.buffer = this.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = Math.min(9000, f * 4);
    bp.Q.value = 1.2;
    const rg = ctx.createGain();
    rg.gain.setValueAtTime(vel * 0.26, t);
    rg.gain.setTargetAtTime(0, t, 0.018);
    r.connect(bp).connect(rg).connect(g);
    o.connect(g).connect(channel.input);
    o.start(t); r.start(t);
    o.stop(t + 1.6); r.stop(t + 0.3);
    return this.buildVoice(channel, g, [o, r], [o.detune], 0.08);
  }

  // ---------- recording ----------

  startRecording() {
    if (!this.ctx) return false;
    if (!this.recordingDestination) {
      this.recordingDestination = this.ctx.createMediaStreamDestination();
      this.master.connect(this.recordingDestination);
    }
    const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
    const type = types.find((t) => window.MediaRecorder?.isTypeSupported?.(t)) || '';
    try {
      this.recorder = new MediaRecorder(this.recordingDestination.stream, type ? { mimeType: type, audioBitsPerSecond: 192000 } : undefined);
    } catch {
      return false;
    }
    this.chunks = [];
    this.recorder.ondataavailable = (e) => { if (e.data.size) this.chunks.push(e.data); };
    this.recorder.start(250);
    return true;
  }

  stopRecording() {
    return new Promise((resolve) => {
      if (!this.recorder) return resolve(null);
      this.recorder.onstop = () => {
        const type = this.recorder.mimeType || 'audio/webm';
        resolve(new Blob(this.chunks, { type }));
        this.recorder = null;
      };
      this.recorder.stop();
    });
  }
}

export const engine = new Engine();
