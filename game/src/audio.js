// Synthesised sound: soft footsteps on stone, a chime for starlight,
// a heavy gate, and a little harp of a victory. No audio files, ever.

export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.stepFlip = false;
  }

  wake() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  tone(freq, dur, { type = 'sine', gain = 0.12, slide = 0, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    amp.gain.setValueAtTime(0, t0);
    amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise(dur, { gain = 0.05, freq = 900, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const amp = this.ctx.createGain();
    amp.gain.value = gain;
    src.connect(filter).connect(amp).connect(this.ctx.destination);
    src.start(t0);
  }

  step() {
    this.stepFlip = !this.stepFlip;
    this.noise(0.07, { gain: 0.028, freq: this.stepFlip ? 620 : 520 });
  }

  bump() { this.tone(96, 0.09, { type: 'triangle', gain: 0.05, slide: -30 }); }
  star() {
    this.tone(1318, 0.22, { gain: 0.09 });
    this.tone(1975, 0.3, { gain: 0.07, delay: 0.06 });
  }
  key() {
    [880, 1174, 1568].forEach((f, i) => this.tone(f, 0.34, { type: 'triangle', gain: 0.1, delay: i * 0.09 }));
    this.noise(0.18, { gain: 0.03, freq: 3200, delay: 0.05 });
  }
  gate() {
    this.tone(73, 0.7, { type: 'sawtooth', gain: 0.05, slide: 24 });
    this.noise(0.6, { gain: 0.05, freq: 240 });
    [523, 659, 784].forEach((f, i) => this.tone(f, 0.5, { gain: 0.08, delay: 0.25 + i * 0.12 }));
  }
  locked() {
    this.tone(196, 0.16, { type: 'square', gain: 0.035 });
    this.tone(185, 0.22, { type: 'square', gain: 0.035, delay: 0.14 });
  }
  sting() { this.tone(740, 0.18, { type: 'sawtooth', gain: 0.05, slide: -420 }); }
  caught() {
    this.tone(392, 0.4, { type: 'triangle', gain: 0.11, slide: -220 });
    this.noise(0.3, { gain: 0.06, freq: 1400 });
  }
  hint() { [1046, 1318, 1568, 2093].forEach((f, i) => this.tone(f, 0.26, { gain: 0.06, delay: i * 0.07 })); }
  lantern() { this.tone(659, 0.3, { type: 'triangle', gain: 0.08 }); this.tone(988, 0.4, { gain: 0.06, delay: 0.08 }); }
  win() {
    [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) =>
      this.tone(f, 0.55, { type: 'triangle', gain: 0.1, delay: i * 0.14 }));
  }
  ui() { this.tone(784, 0.1, { type: 'triangle', gain: 0.05 }); }
}
