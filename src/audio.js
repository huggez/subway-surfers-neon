/* Subway Surfers: Neon Edition — fully synthesized audio (no external files) */
(function () {
  'use strict';
  const SS = window.SS;
  const NOTE = m => 440 * Math.pow(2, (m - 69) / 12);

  class Sound {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.musicGain = null;
      this.sfxGain = null;
      this.noiseBuf = null;
      this.musicEnabled = true;
      this.sfxEnabled = true;
      this.musicPlaying = false;
      this.ducked = false;
      this.timer = null;
      this.step = 0;
      this.nextTime = 0;
      this.bpm = 114;
      this.stepDur = 60 / this.bpm / 4;
      this.chords = [
        { root: 33, notes: [57, 60, 64, 69] },  // Am
        { root: 29, notes: [53, 57, 60, 65] },  // F
        { root: 36, notes: [60, 64, 67, 72] },  // C
        { root: 31, notes: [55, 59, 62, 67] }   // G
      ];
      this.bassPat = [0, 0, 12, 0, 0, 12, 0, 7];
      this.arpPat = [0, 1, 2, 3, 2, 1, 0, 2, 1, 3, 2, 1, 0, 2, 3, 1];
    }

    ensure() {
      if (this.ctx) return true;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.75;
        this.master.connect(this.ctx.destination);
        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = this.musicEnabled ? (this.ducked ? 0.13 : 0.34) : 0;
        this.musicGain.connect(this.master);
        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = this.sfxEnabled ? 0.58 : 0;
        this.sfxGain.connect(this.master);
        const len = Math.floor(this.ctx.sampleRate * 0.6);
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      } catch (e) {
        this.ctx = null;
        return false;
      }
      return true;
    }

    unlock() {
      if (!this.ensure()) return;
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    }

    setMusicEnabled(on) {
      this.musicEnabled = !!on;
      if (this.musicGain) this.musicGain.gain.setTargetAtTime(this.musicEnabled ? (this.ducked ? 0.13 : 0.34) : 0, this.ctx.currentTime, 0.03);
    }

    setSfxEnabled(on) {
      this.sfxEnabled = !!on;
      if (this.sfxGain) this.sfxGain.gain.setTargetAtTime(this.sfxEnabled ? 0.58 : 0, this.ctx.currentTime, 0.02);
    }

    duck(on) {
      this.ducked = !!on;
      if (this.musicGain) this.musicGain.gain.setTargetAtTime(this.musicEnabled ? (this.ducked ? 0.13 : 0.34) : 0, this.ctx.currentTime, 0.08);
    }

    startMusic() {
      if (!this.ensure()) return;
      this.unlock();
      if (this.musicPlaying) return;
      this.musicPlaying = true;
      this.step = 0;
      this.nextTime = this.ctx.currentTime + 0.1;
      this.timer = setInterval(() => this.scheduler(), 40);
    }

    stopMusic() {
      if (this.timer) clearInterval(this.timer);
      this.timer = null;
      this.musicPlaying = false;
    }

    scheduler() {
      if (!this.ctx || !this.musicPlaying) return;
      const now = this.ctx.currentTime;
      if (this.nextTime < now - 0.25) this.nextTime = now + 0.05;
      while (this.nextTime < now + 0.16) {
        this.scheduleStep(this.step, this.nextTime);
        this.step = (this.step + 1) % 64;
        this.nextTime += this.stepDur;
      }
    }

    scheduleStep(step, t) {
      const bar = Math.floor(step / 16) % 4;
      const s = step % 16;
      const ch = this.chords[bar];
      // kick
      if (s === 0 || s === 8 || (s === 14 && bar % 2 === 1)) this.kick(t, s === 0 ? 0.85 : 0.7);
      // snare / clap
      if (s === 4 || s === 12) this.snare(t);
      // hats
      if (s % 2 === 0) this.hat(t, s % 4 === 2 ? 0.24 : 0.12, s === 14);
      // bass
      if (s % 2 === 0) {
        const idx = s / 2;
        this.bass(t, NOTE(ch.root + this.bassPat[idx]), this.stepDur * 1.65);
      }
      // pad
      if (s === 0) {
        for (const n of ch.notes) this.pad(t, NOTE(n - 12), this.stepDur * 15.5, 0.032);
      }
      // arp
      const n = ch.notes[this.arpPat[s]] + 12;
      if (!(bar === 0 && s < 4)) this.pluck(t, NOTE(n), this.stepDur * 0.9, 0.034);
    }

    kick(t, vol) {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(46, t + 0.12);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      o.connect(g).connect(this.musicGain);
      o.start(t); o.stop(t + 0.24);
    }

    noise(t, dur, vol, filterType, freq, q, dest) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = filterType; f.frequency.value = freq; f.Q.value = q || 0.8;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(f).connect(g).connect(dest || this.musicGain);
      src.start(t); src.stop(t + dur + 0.02);
    }

    snare(t) {
      this.noise(t, 0.17, 0.42, 'bandpass', 1900, 0.9);
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(190, t);
      g.gain.setValueAtTime(0.22, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      o.connect(g).connect(this.musicGain); o.start(t); o.stop(t + 0.12);
    }

    hat(t, vol, open) {
      this.noise(t, open ? 0.16 : 0.045, vol, 'highpass', 8200, 0.7);
    }

    bass(t, freq, dur) {
      const o = this.ctx.createOscillator(), o2 = this.ctx.createOscillator(), g = this.ctx.createGain(), f = this.ctx.createBiquadFilter();
      o.type = 'sawtooth'; o2.type = 'square';
      o.frequency.value = freq; o2.frequency.value = freq / 2;
      f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(260, t + dur);
      f.Q.value = 2.5;
      g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(0.26, t + 0.012); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(f); o2.connect(f); f.connect(g).connect(this.musicGain);
      o.start(t); o2.start(t); o.stop(t + dur + 0.03); o2.stop(t + dur + 0.03);
    }

    pad(t, freq, dur, vol) {
      for (const det of [-7, 6]) {
        const o = this.ctx.createOscillator(), g = this.ctx.createGain(), f = this.ctx.createBiquadFilter();
        o.type = 'triangle'; o.frequency.value = freq; o.detune.value = det;
        f.type = 'lowpass'; f.frequency.value = 1100;
        g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(vol, t + 0.35); g.gain.setValueAtTime(vol, t + dur - 0.3); g.gain.linearRampToValueAtTime(0.001, t + dur);
        o.connect(f).connect(g).connect(this.musicGain);
        o.start(t); o.stop(t + dur + 0.05);
      }
    }

    pluck(t, freq, dur, vol) {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain(), f = this.ctx.createBiquadFilter();
      o.type = 'square'; o.frequency.value = freq;
      f.type = 'lowpass'; f.frequency.setValueAtTime(2600, t); f.frequency.exponentialRampToValueAtTime(700, t + dur);
      g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(f).connect(g).connect(this.musicGain);
      o.start(t); o.stop(t + dur + 0.03);
    }

    /* ---------- SFX ---------- */
    tone(freq, freq2, dur, type, vol, delay) {
      if (!this.sfxEnabled || !this.ensure()) return;
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      const t = this.ctx.currentTime + (delay || 0);
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t);
      if (freq2) o.frequency.exponentialRampToValueAtTime(freq2, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol || 0.2, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(this.sfxGain);
      o.start(t); o.stop(t + dur + 0.03);
    }

    noiseSfx(dur, vol, freq, type, delay) {
      if (!this.sfxEnabled || !this.ensure()) return;
      const t = this.ctx.currentTime + (delay || 0);
      this.noise(t, dur, vol, type || 'lowpass', freq || 1200, 0.8, this.sfxGain);
    }

    sfx(name) {
      if (!this.sfxEnabled || !this.ensure()) return;
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      switch (name) {
        case 'click': this.tone(640, 420, 0.055, 'triangle', 0.12); break;
        case 'jump': this.tone(310, 690, 0.16, 'triangle', 0.2); break;
        case 'land': this.tone(130, 60, 0.09, 'sine', 0.18); break;
        case 'roll': this.tone(240, 85, 0.18, 'sawtooth', 0.1); this.noiseSfx(0.18, 0.12, 700, 'lowpass'); break;
        case 'lane': this.tone(430, 560, 0.055, 'sine', 0.08); break;
        case 'coin': this.tone(988, null, 0.07, 'square', 0.07); this.tone(1319, null, 0.12, 'square', 0.07, 0.055); break;
        case 'powerup': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, null, 0.14, 'triangle', 0.16, i * 0.055)); break;
        case 'shield': [392, 523, 659].forEach((f, i) => this.tone(f, null, 0.25, 'sine', 0.17, i * 0.04)); break;
        case 'shieldBreak': this.tone(700, 160, 0.28, 'sawtooth', 0.17); this.noiseSfx(0.2, 0.22, 1400, 'bandpass'); break;
        case 'crash': this.noiseSfx(0.42, 0.5, 520, 'lowpass'); this.tone(180, 38, 0.5, 'sawtooth', 0.24); this.tone(90, 30, 0.4, 'square', 0.14, 0.03); break;
        case 'buy': this.tone(784, null, 0.09, 'triangle', 0.15); this.tone(1047, null, 0.18, 'triangle', 0.15, 0.08); break;
        case 'equip': this.tone(440, 880, 0.12, 'sine', 0.15); break;
        case 'error': this.tone(190, 140, 0.16, 'sawtooth', 0.14); break;
        case 'ban': for (let i = 0; i < 3; i++) { this.tone(520, 520, 0.16, 'sawtooth', 0.17, i * 0.34); this.tone(385, 385, 0.16, 'sawtooth', 0.17, i * 0.34 + 0.17); } this.noiseSfx(0.5, 0.3, 250, 'lowpass'); break;
        case 'unban': [330, 440, 550, 660].forEach((f, i) => this.tone(f, null, 0.16, 'triangle', 0.14, i * 0.07)); break;
        case 'mission': [659, 784, 988, 1319].forEach((f, i) => this.tone(f, null, 0.22, 'triangle', 0.14, i * 0.08)); break;
        case 'warn': this.tone(880, 880, 0.09, 'square', 0.09); this.tone(660, 660, 0.12, 'square', 0.09, 0.11); break;
        case 'whoosh': this.noiseSfx(0.22, 0.16, 900, 'bandpass'); break;
        case 'gameover': [392, 330, 262, 196].forEach((f, i) => this.tone(f, null, 0.3, 'triangle', 0.16, i * 0.16)); break;
      }
    }
  }

  SS.Sound = Sound;
  SS.sound = new Sound();
})();
