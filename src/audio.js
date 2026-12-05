(function () {
  class RetroAudio {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    playTone(freq, endFreq, duration, type = 'square', gainVal = 0.12) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);

      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    }

    playNoise(duration, gainVal = 0.1, highpass = 800) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const bufferSize = Math.floor(this.ctx.sampleRate * duration);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const src = this.ctx.createBufferSource();
      src.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = highpass;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now);
    }

    slash() {
      this.playNoise(0.09, 0.14, 1400);
      this.playTone(520, 140, 0.08, 'triangle', 0.09);
    }

    shuriken() {
      this.playTone(950, 420, 0.07, 'sine', 0.08);
      this.playNoise(0.05, 0.06, 2600);
    }

    hit() {
      this.playTone(210, 70, 0.11, 'sawtooth', 0.13);
      this.playNoise(0.07, 0.1, 600);
    }

    playerHurt() {
      this.playTone(170, 55, 0.22, 'sawtooth', 0.18);
    }

    dash() {
      this.playNoise(0.14, 0.12, 900);
      this.playTone(300, 650, 0.11, 'sine', 0.07);
    }

    pickup() {
      this.playTone(523, 784, 0.1, 'square', 0.07);
      setTimeout(() => this.playTone(784, 1046, 0.12, 'square', 0.07), 70);
    }

    waveClear() {
      const notes = [392, 493, 587, 784];
      notes.forEach((n, idx) => {
        setTimeout(() => this.playTone(n, n * 1.02, 0.14, 'triangle', 0.1), idx * 90);
      });
    }

    levelUp() {
      const notes = [523, 659, 784, 1046];
      notes.forEach((n, idx) => {
        setTimeout(() => this.playTone(n, n * 1.05, 0.16, 'square', 0.08), idx * 75);
      });
    }

    sealFire() {
      this.playNoise(0.28, 0.18, 350);
      this.playTone(240, 80, 0.25, 'sawtooth', 0.14);
    }

    sealLightning() {
      this.playTone(1200, 280, 0.12, 'sawtooth', 0.13);
      setTimeout(() => this.playTone(950, 220, 0.12, 'square', 0.1), 60);
    }

    sealShield() {
      this.playTone(320, 640, 0.18, 'sine', 0.12);
      setTimeout(() => this.playTone(480, 720, 0.2, 'triangle', 0.1), 80);
    }

    sealWind() {
      this.playNoise(0.24, 0.15, 1100);
      this.playTone(380, 760, 0.18, 'sine', 0.09);
    }

    sealFail() {
      this.playTone(190, 95, 0.2, 'sawtooth', 0.12);
    }

    gameOver() {
      const notes = [300, 240, 180, 110];
      notes.forEach((n, idx) => {
        setTimeout(() => this.playTone(n, n * 0.85, 0.2, 'sawtooth', 0.12), idx * 140);
      });
    }
  }

  window.NinjaAudio = new RetroAudio();
})();
