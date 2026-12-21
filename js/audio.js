// Procedural Web Audio sound engine for tactile origami paper folds & brass pulses

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(m) {
    this.muted = Boolean(m);
  }

  playTone(freq, duration = 0.16, type = 'triangle', gainPeak = 0.12, slideTo = null) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playPaperNoise(duration = 0.08, gainPeak = 0.08, centerFreq = 1900) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * duration);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(centerFreq, now);
    filter.Q.setValueAtTime(1.4, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainPeak, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.ctx.destination);
    src.start(now);
  }

  pulse() {
    this.playPaperNoise(0.07, 0.07, 1100);
    this.playTone(392, 0.22, 'triangle', 0.14, 523.25);
    this.playTone(784, 0.14, 'sine', 0.05, 659.25);
  }

  fold(isAuto = false) {
    this.playPaperNoise(0.065, isAuto ? 0.05 : 0.09, isAuto ? 2600 : 2100);
    this.playTone(isAuto ? 620 : 480, 0.06, 'sine', 0.05, isAuto ? 780 : 340);
  }

  locked() {
    this.playTone(150, 0.09, 'square', 0.05, 110);
  }

  split() {
    this.playTone(587.3, 0.14, 'sine', 0.07, 880);
  }

  invert() {
    this.playTone(330, 0.18, 'triangle', 0.09, 660);
  }

  charge() {
    this.playTone(294, 0.22, 'sine', 0.08, 440);
  }

  release() {
    this.playTone(523.25, 0.18, 'triangle', 0.1, 659.25);
  }

  relay() {
    this.playPaperNoise(0.05, 0.06, 1500);
    this.playTone(740, 0.12, 'triangle', 0.08, 554.37);
  }

  blocked() {
    this.playPaperNoise(0.11, 0.12, 850);
    this.playTone(170, 0.18, 'sawtooth', 0.07, 72);
  }

  wrongColor() {
    this.playTone(210, 0.2, 'sawtooth', 0.06, 145);
  }

  creatureHit(ratio = 0.5) {
    const base = 440 + ratio * 220;
    this.playTone(base, 0.24, 'triangle', 0.12, base * 1.12);
  }

  creaturePowered() {
    this.playTone(523.25, 0.32, 'triangle', 0.12);
    setTimeout(() => this.playTone(659.25, 0.34, 'triangle', 0.11), 70);
    setTimeout(() => this.playTone(783.99, 0.48, 'sine', 0.1), 140);
  }

  decay() {
    this.playTone(320, 0.18, 'sine', 0.06, 200);
  }

  win() {
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((f, idx) => {
      setTimeout(() => this.playTone(f, 0.58, idx === 3 ? 'sine' : 'triangle', 0.11), idx * 85);
    });
  }

  lose() {
    this.playTone(261.63, 0.28, 'triangle', 0.09, 220);
    setTimeout(() => this.playTone(196, 0.42, 'sine', 0.09, 130.81), 170);
  }
}

export const sound = new SoundEngine();
