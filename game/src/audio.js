// audio.js — every sound in Thunder Derby is synthesised with WebAudio.
// No audio files are shipped: kick thump, referee whistle, crowd cheer and goal
// horn are all built from oscillators and filtered noise at run time.

const AudioSynth = {
  ctx: null,
  muted: false,

  // Create the context on the first user gesture; headless runs never call this.
  ensure() {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    } catch (e) { this.ctx = null; }
  },

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  },

  // A short low thump for a kick: a sine that falls from 160 Hz to 60 Hz.
  kick(power) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(160 + 60 * power, t);
      osc.frequency.exponentialRampToValueAtTime(55, t + 0.12);
      gain.gain.setValueAtTime(0.5 * (0.5 + power), t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.15);
    } catch (e) { /* sound is decoration, never a crash */ }
  },

  // Referee whistle: two bursts of a bright square wave with vibrato.
  whistle(long) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const bursts = long ? [0, 0.35, 0.7] : [0];
      for (const off of bursts) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const lfo = this.ctx.createOscillator();
        const lfoGain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.value = 2350;
        lfo.frequency.value = 32;
        lfoGain.gain.value = 120;
        lfo.connect(lfoGain).connect(osc.frequency);
        gain.gain.setValueAtTime(0.0001, t + off);
        gain.gain.exponentialRampToValueAtTime(0.16, t + off + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, t + off + 0.3);
        osc.connect(gain).connect(this.ctx.destination);
        osc.start(t + off);
        osc.stop(t + off + 0.32);
        lfo.start(t + off);
        lfo.stop(t + off + 0.32);
      }
    } catch (e) { /* sound is decoration, never a crash */ }
  },

  // Crowd cheer: a swell of filtered noise, louder the bigger the moment.
  cheer(strength) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const len = Math.floor(this.ctx.sampleRate * 1.6);
      const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      filter.Q.value = 0.6;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.5 * strength, t + 0.25);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
      src.connect(filter).connect(gain).connect(this.ctx.destination);
      src.start(t);
    } catch (e) { /* sound is decoration, never a crash */ }
  },

  // Goal horn: a short rising sawtooth chord.
  goalHorn() {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      for (const freq of [220, 277, 330]) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.linearRampToValueAtTime(freq * 1.25, t + 0.7);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.12, t + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
        osc.connect(gain).connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.85);
      }
    } catch (e) { /* sound is decoration, never a crash */ }
  },
};
