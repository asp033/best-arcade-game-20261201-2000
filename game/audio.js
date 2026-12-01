// SoundEngine — every sound is synthesised with WebAudio oscillators and
// filtered noise. No audio files, no network, nothing loads before the first
// key press or click (the context is created lazily).

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.noiseSeed = 0x9e3779b9;
  }

  // Tiny deterministic generator for the noise buffer (not gameplay).
  nextNoiseSample() {
    this.noiseSeed = (this.noiseSeed * 1664525 + 1013904223) >>> 0;
    return this.noiseSeed / 4294967296;
  }

  // Call from the first user gesture; browsers only allow audio after one.
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    this.ctx = new AudioContextClass();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.16;
    this.master.connect(this.ctx.destination);
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol, filterFreq) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (this.nextNoiseSample() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  // Core collected: a bright blip that climbs in pitch with the combo.
  collect(combo) {
    const base = 520 + Math.min(combo, 20) * 22;
    this.tone(base, 0.12, 'sine', 0.5, base * 1.6);
    this.tone(base * 2, 0.08, 'triangle', 0.18);
  }

  graze() {
    this.tone(1180, 0.06, 'sine', 0.22, 1500);
  }

  dash() {
    this.noise(0.18, 0.35, 2400);
    this.tone(220, 0.16, 'sawtooth', 0.14, 520);
  }

  shatter() {
    this.noise(0.22, 0.4, 1600);
    this.tone(180, 0.2, 'square', 0.16, 60);
  }

  hit() {
    this.noise(0.4, 0.6, 900);
    this.tone(140, 0.35, 'sawtooth', 0.4, 40);
  }

  extraLife() {
    this.tone(660, 0.1, 'sine', 0.35);
    setTimeout(() => this.tone(880, 0.14, 'sine', 0.35), 90);
    setTimeout(() => this.tone(1320, 0.18, 'sine', 0.3), 180);
  }

  waveClear() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.16, 'triangle', 0.32), i * 95);
    });
  }

  gameOver() {
    const notes = [392, 330, 262, 196];
    notes.forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.3, 'sawtooth', 0.22, f * 0.9), i * 160);
    });
  }

  start() {
    this.tone(440, 0.1, 'triangle', 0.3, 660);
    setTimeout(() => this.tone(660, 0.14, 'triangle', 0.3, 880), 100);
  }
}
