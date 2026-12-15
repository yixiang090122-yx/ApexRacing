// Procedural Web Audio API Sound Effects Engine for APEX 1v1
(function (global) {
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = localStorage.getItem('apex_muted') === '1';
      this.engineOsc = null;
      this.engineOsc2 = null;
      this.engineGain = null;
      this.nitroNode = null;
      this.nitroGain = null;
    }

    _ensureCtx() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    toggleMute() {
      this.muted = !this.muted;
      localStorage.setItem('apex_muted', this.muted ? '1' : '0');
      if (this.muted) this.stopEngine();
      return this.muted;
    }

    _tone(freq, duration, type = 'sine', vol = 0.14, endFreq = null, delay = 0) {
      const ctx = this._ensureCtx();
      if (!ctx) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);

      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    _noise(duration, vol = 0.12, filterFreq = 1200) {
      const ctx = this._ensureCtx();
      if (!ctx) return;
      const bufferSize = Math.floor(ctx.sampleRate * duration);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();
    }

    click() {
      this._tone(620, 0.045, 'triangle', 0.08, 420);
    }

    error() {
      this._tone(180, 0.14, 'sawtooth', 0.12, 110);
      this._tone(140, 0.16, 'sawtooth', 0.1, 95, 0.1);
    }

    loginSuccess() {
      this._tone(440, 0.12, 'triangle', 0.12);
      this._tone(554, 0.12, 'triangle', 0.12, null, 0.09);
      this._tone(659, 0.22, 'triangle', 0.14, null, 0.18);
    }

    purchase() {
      // Mechanical wrench + cash chime
      this._tone(880, 0.09, 'sine', 0.14);
      this._tone(1320, 0.18, 'triangle', 0.15, null, 0.08);
    }

    levelUp() {
      [523, 659, 784, 1046].forEach((f, i) => {
        this._tone(f, 0.18, 'triangle', 0.15, null, i * 0.09);
      });
    }

    rewardOpen() {
      [392, 523, 659, 784].forEach((f, i) => {
        this._tone(f, 0.16, 'sine', 0.14, null, i * 0.07);
      });
    }

    countdownBeep(isGo = false) {
      if (isGo) {
        this._tone(880, 0.32, 'square', 0.13);
        this._tone(1174, 0.35, 'triangle', 0.12, null, 0.04);
      } else {
        this._tone(440, 0.16, 'square', 0.11);
      }
    }

    gearShift(hasTurbo = false) {
      this._tone(210, 0.07, 'sawtooth', 0.14, 90);
      this._noise(0.08, 0.08, 2200);
      if (hasTurbo) {
        // Turbo blow-off valve (BOV) flutter
        this._tone(1850, 0.11, 'sine', 0.07, 900, 0.02);
        this._noise(0.14, 0.11, 3600);
      }
    }

    stall() {
      this._tone(140, 0.35, 'sawtooth', 0.18, 42);
      this._noise(0.2, 0.1, 400);
    }

    restartEngine() {
      // Starter crank + ignition roar
      this._tone(120, 0.1, 'sawtooth', 0.12, 160, 0);
      this._tone(130, 0.1, 'sawtooth', 0.12, 175, 0.11);
      this._tone(160, 0.28, 'sawtooth', 0.16, 280, 0.22);
    }

    carStartup() {
      // Ignition crank + deep exhaust bark + settle to idle
      this._tone(110, 0.09, 'sawtooth', 0.11, 145, 0);
      this._tone(125, 0.09, 'sawtooth', 0.11, 165, 0.1);
      this._tone(190, 0.26, 'sawtooth', 0.18, 95, 0.2);
      this._tone(95, 0.22, 'triangle', 0.14, 58, 0.32);
    }

    finish(won) {
      this.stopEngine();
      if (won) {
        [523, 659, 784, 1046].forEach((f, i) => {
          this._tone(f, 0.24, 'triangle', 0.16, null, i * 0.1);
        });
      } else {
        this._tone(392, 0.18, 'triangle', 0.12);
        this._tone(330, 0.28, 'triangle', 0.12, null, 0.16);
      }
    }

    startEngine(opts = {}) {
      const ctx = this._ensureCtx();
      if (!ctx || this.engineOsc) return;

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc1.frequency.value = 48;
      osc2.frequency.value = 96;

      filter.type = 'lowpass';
      filter.frequency.value = 340;

      gain.gain.value = 0.05;

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc1.start();
      osc2.start();

      this.engineOsc = osc1;
      this.engineOsc2 = osc2;
      this.engineGain = gain;

      if (opts.hasTurbo) {
        const tOsc = ctx.createOscillator();
        const tGain = ctx.createGain();
        tOsc.type = 'sine';
        tOsc.frequency.value = 650;
        tGain.gain.value = 0.001;
        tOsc.connect(tGain);
        tGain.connect(ctx.destination);
        tOsc.start();
        this.turboOsc = tOsc;
        this.turboGain = tGain;
      }

      if (opts.hasSupercharger) {
        const scOsc = ctx.createOscillator();
        const scFilter = ctx.createBiquadFilter();
        const scGain = ctx.createGain();
        scOsc.type = 'sawtooth';
        scOsc.frequency.value = 380;
        scFilter.type = 'bandpass';
        scFilter.frequency.value = 1100;
        scFilter.Q.value = 4.5;
        scGain.gain.value = 0.001;
        scOsc.connect(scFilter);
        scFilter.connect(scGain);
        scGain.connect(ctx.destination);
        scOsc.start();
        this.scOsc = scOsc;
        this.scGain = scGain;
      }
    }

    updateEngine(rpm, stalled, nitroActive) {
      if (this.muted || !this.ctx) return;
      if (!this.engineOsc) this.startEngine();
      if (!this.engineOsc || !this.engineGain) return;

      if (stalled) {
        this.engineGain.gain.setTargetAtTime(0.001, this.ctx.currentTime, 0.05);
        if (this.turboGain) this.turboGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
        if (this.scGain) this.scGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
        return;
      }

      const norm = Math.max(0, Math.min(1, (rpm - 800) / 7400));
      const baseFreq = 44 + norm * 145 + (nitroActive ? 35 : 0);
      this.engineOsc.frequency.setTargetAtTime(baseFreq, this.ctx.currentTime, 0.04);
      this.engineOsc2.frequency.setTargetAtTime(baseFreq * 2, this.ctx.currentTime, 0.04);
      this.engineGain.gain.setTargetAtTime(0.045 + norm * 0.06, this.ctx.currentTime, 0.05);

      if (this.turboOsc && this.turboGain) {
        const turboFreq = 650 + Math.pow(norm, 1.3) * 1850 + (nitroActive ? 300 : 0);
        this.turboOsc.frequency.setTargetAtTime(turboFreq, this.ctx.currentTime, 0.06);
        this.turboGain.gain.setTargetAtTime(0.005 + norm * 0.032, this.ctx.currentTime, 0.06);
      }

      if (this.scOsc && this.scGain) {
        const scFreq = 360 + norm * 1350 + (nitroActive ? 220 : 0);
        this.scOsc.frequency.setTargetAtTime(scFreq, this.ctx.currentTime, 0.04);
        this.scGain.gain.setTargetAtTime(0.012 + norm * 0.04, this.ctx.currentTime, 0.04);
      }

      if (nitroActive && Math.random() < 0.35) {
        this._noise(0.08, 0.06, 2800);
      }
    }

    stopEngine() {
      if (this.engineOsc) {
        try { this.engineOsc.stop(); } catch {}
        try { this.engineOsc2.stop(); } catch {}
        this.engineOsc = null;
        this.engineOsc2 = null;
        this.engineGain = null;
      }
      if (this.turboOsc) {
        try { this.turboOsc.stop(); } catch {}
        this.turboOsc = null;
        this.turboGain = null;
      }
      if (this.scOsc) {
        try { this.scOsc.stop(); } catch {}
        this.scOsc = null;
        this.scGain = null;
      }
    }
  }

  global.SFX = new SoundEngine();
})(window);
