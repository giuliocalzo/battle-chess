// Retro 1988 Amiga / AdLib WebAudio Synthesizer for Battle Chess

class BattleAudio {
  constructor() {
    this.ctx = null;
    this.sfxEnabled = true;
    this.musicEnabled = false;
    this._musicTimer = null;
    this._musicStep = 0;
  }

  _ensure() {
    if (!this.sfxEnabled && !this.musicEnabled) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlock() {
    this._ensure();
  }

  _tone(freq, dur, type = 'square', vol = 0.12, slideTo = null, delay = 0) {
    if (!this.sfxEnabled) return;
    const ctx = this._ensure();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _noise(dur, vol = 0.12, filterFreq = 1200, delay = 0, filterType = 'bandpass') {
    if (!this.sfxEnabled) return;
    const ctx = this._ensure();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const sampleRate = ctx.sampleRate;
    const len = Math.max(1, Math.floor(sampleRate * dur));
    const buf = ctx.createBuffer(1, len, sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, t);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  select() {
    this._tone(440, 0.06, 'triangle', 0.1, 560);
  }

  step(pieceType) {
    if (pieceType === 'r') {
      // Heavy stone golem stomp!
      this._tone(85, 0.14, 'triangle', 0.2, 36);
      this._noise(0.11, 0.12, 320, 0, 'lowpass');
    } else if (pieceType === 'n') {
      // Horse hoof clip-clop!
      this._tone(240, 0.045, 'triangle', 0.11, 140, 0);
      this._tone(310, 0.045, 'triangle', 0.09, 170, 0.065);
    } else if (pieceType === 'q') {
      // Ethereal magical glide
      this._tone(580, 0.12, 'sine', 0.06, 820);
    } else {
      // Armored boot step
      this._tone(150, 0.055, 'triangle', 0.09, 75);
      this._noise(0.04, 0.05, 800);
    }
  }

  attack(pieceType) {
    if (pieceType === 'r') {
      // Seismic stone smash!
      this._tone(110, 0.32, 'sawtooth', 0.22, 28);
      this._noise(0.28, 0.22, 420, 0, 'lowpass');
    } else if (pieceType === 'q') {
      // Arcane lightning blast!
      this._tone(960, 0.26, 'sawtooth', 0.13, 210);
      this._tone(1340, 0.22, 'square', 0.08, 320, 0.03);
      this._noise(0.22, 0.14, 2400, 0.02, 'highpass');
    } else if (pieceType === 'b') {
      // Divine/dark staff smite!
      this._tone(520, 0.2, 'triangle', 0.13, 880);
      this._tone(780, 0.25, 'square', 0.08, 390, 0.05);
      this._noise(0.14, 0.1, 1800, 0.05);
    } else if (pieceType === 'n') {
      // Jousting lance impact!
      this._tone(320, 0.16, 'sawtooth', 0.15, 110);
      this._noise(0.16, 0.16, 1500);
      this._tone(920, 0.12, 'square', 0.09, 640, 0.02);
    } else {
      // Sword clash & cleave!
      this._noise(0.14, 0.14, 2200);
      this._tone(1180, 0.15, 'square', 0.11, 520);
      this._tone(840, 0.12, 'triangle', 0.09, 410, 0.03);
    }
  }

  parry() {
    this._tone(1420, 0.1, 'square', 0.09, 920);
    this._noise(0.08, 0.1, 3200, 0, 'highpass');
  }

  death(pieceType) {
    if (pieceType === 'r') {
      // Stone turret crumbling into rubble
      this._noise(0.45, 0.2, 520, 0, 'lowpass');
      this._tone(120, 0.35, 'sawtooth', 0.15, 32);
      this._noise(0.25, 0.14, 900, 0.16, 'bandpass');
    } else {
      // Dramatic retro tumble & armor clatter
      this._tone(340, 0.28, 'sawtooth', 0.12, 95);
      this._noise(0.22, 0.14, 1100, 0.12);
      this._tone(140, 0.16, 'triangle', 0.14, 55, 0.22);
    }
  }

  check() {
    this._tone(440, 0.14, 'sawtooth', 0.11, null, 0);
    this._tone(554.37, 0.14, 'sawtooth', 0.11, null, 0.12);
    this._tone(659.25, 0.28, 'sawtooth', 0.12, null, 0.24);
  }

  castle() {
    this._tone(130, 0.25, 'triangle', 0.16, 80);
    this._tone(261.63, 0.15, 'square', 0.08, null, 0.08);
    this._tone(329.63, 0.15, 'square', 0.08, null, 0.2);
    this._tone(392.0, 0.24, 'square', 0.09, null, 0.32);
  }

  promote() {
    const notes = [392, 493.88, 587.33, 783.99, 987.77];
    notes.forEach((n, i) => this._tone(n, 0.18, 'triangle', 0.11, null, i * 0.075));
  }

  victory() {
    const fanfare = [
      [392.0, 0.14, 0.0],
      [392.0, 0.14, 0.15],
      [392.0, 0.14, 0.30],
      [523.25, 0.38, 0.45],
      [440.0, 0.16, 0.86],
      [493.88, 0.16, 1.04],
      [523.25, 0.55, 1.22],
    ];
    for (const [f, d, at] of fanfare) {
      this._tone(f, d, 'square', 0.09, null, at);
      this._tone(f * 0.5, d, 'triangle', 0.08, null, at);
    }
  }

  // Toggleable 1988 Medieval Harpsichord / Amiga Chiptune Theme
  setMusic(enabled) {
    this.musicEnabled = enabled;
    if (this._musicTimer) {
      clearInterval(this._musicTimer);
      this._musicTimer = null;
    }
    if (!enabled) return;
    this._ensure();
    // Dorian medieval court melody (D minor / D Dorian)
    const melody = [
      293.66, 349.23, 440.00, 392.00, 349.23, 329.63, 293.66, 0,
      329.63, 392.00, 440.00, 493.88, 440.00, 392.00, 329.63, 0,
      293.66, 349.23, 440.00, 523.25, 493.88, 440.00, 392.00, 349.23,
      329.63, 293.66, 261.63, 293.66, 293.66, 0, 0, 0,
    ];
    const bass = [
      146.83, 0, 146.83, 0, 174.61, 0, 146.83, 0,
      130.81, 0, 130.81, 0, 164.81, 0, 130.81, 0,
      146.83, 0, 174.61, 0, 196.00, 0, 174.61, 0,
      164.81, 0, 130.81, 0, 146.83, 0, 146.83, 0,
    ];

    this._musicTimer = setInterval(() => {
      if (!this.musicEnabled) return;
      const ctx = this._ensure();
      if (!ctx || ctx.state !== 'running') return;
      const idx = this._musicStep % melody.length;
      const m = melody[idx];
      const b = bass[idx];
      const t = ctx.currentTime;
      if (m > 0) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(m, t);
        g.gain.setValueAtTime(0.035, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.26);
      }
      if (b > 0) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(b, t);
        g.gain.setValueAtTime(0.045, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.30);
      }
      this._musicStep++;
    }, 260);
  }
}

export const audio = new BattleAudio();
