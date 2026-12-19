const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

// Cheerful looping C-major / A-minor / F-major / G-major marimba melody
const MUSIC_MELODY: Array<number | null> = [
  523.25, 659.25, 783.99, 659.25, 880.0, null, 783.99, 659.25,
  440.0, 523.25, 659.25, 523.25, 783.99, null, 659.25, 523.25,
  349.23, 440.0, 523.25, 659.25, 698.46, null, 523.25, 440.0,
  392.0, 493.88, 587.33, 783.99, 659.25, null, 587.33, 493.88,
];

const MUSIC_BASS: Array<number | null> = [
  130.81, null, null, null, 130.81, null, 196.0, null,
  110.0, null, null, null, 110.0, null, 164.81, null,
  87.31, null, null, null, 87.31, null, 130.81, null,
  98.0, null, null, null, 98.0, null, 146.83, null,
];

class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;

  private enabled = true;
  private sfxVolume = 0.85;
  private musicEnabled = true;
  private musicVolume = 0.45;
  private musicDucked = false;

  private musicTimer: number | null = null;
  private musicStep = 0;

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.syncGainNodes();
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setSfxVolume(vol: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    this.syncGainNodes();
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    this.syncGainNodes();
    if (enabled && this.ctx && this.ctx.state === 'running') {
      this.startMusicLoop();
    } else if (!enabled) {
      this.stopMusicLoop();
    }
  }

  public setMusicVolume(vol: number): void {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    this.syncGainNodes();
  }

  public setMusicDucked(ducked: boolean): void {
    this.musicDucked = ducked;
    this.syncGainNodes();
  }

  private syncGainNodes(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.sfxGain) {
      this.sfxGain.gain.setTargetAtTime(this.enabled ? this.sfxVolume : 0, now, 0.025);
    }
    if (this.musicGain) {
      const target = this.musicEnabled ? this.musicVolume * (this.musicDucked ? 0.35 : 1) * 0.42 : 0;
      this.musicGain.gain.setTargetAtTime(target, now, 0.08);
    }
  }

  private ensureContext(forMusic = false): AudioContext | null {
    if (!forMusic && !this.enabled) return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = this.enabled ? this.sfxVolume : 0;
        this.sfxGain.connect(this.ctx.destination);

        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value =
          this.musicEnabled ? this.musicVolume * (this.musicDucked ? 0.35 : 1) * 0.42 : 0;
        this.musicGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public unlock(): void {
    const ctx = this.ensureContext(true);
    if (ctx && this.musicEnabled) {
      this.syncGainNodes();
      this.startMusicLoop();
    }
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null || !this.musicEnabled) return;
    // Gentle 118 BPM eighth-note marimba loop (~254ms per step)
    const stepMs = 260;
    const playStep = () => {
      if (!this.musicEnabled || !this.ctx || !this.musicGain || this.ctx.state !== 'running') {
        return;
      }
      const now = this.ctx.currentTime;
      const idx = this.musicStep % MUSIC_MELODY.length;
      const note = MUSIC_MELODY[idx];
      const bass = MUSIC_BASS[idx];

      if (note !== null) {
        const osc = this.ctx.createOscillator();
        const filt = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(note, now);

        filt.type = 'lowpass';
        filt.frequency.setValueAtTime(1650, now);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.24, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

        osc.connect(filt);
        filt.connect(gain);
        gain.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 0.34);
      }

      if (bass !== null) {
        const osc = this.ctx.createOscillator();
        const filt = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(bass, now);

        filt.type = 'lowpass';
        filt.frequency.setValueAtTime(420, now);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.32, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.56);

        osc.connect(filt);
        filt.connect(gain);
        gain.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 0.58);
      }

      // Soft airy chord shimmer at the start of every 8-step bar
      if (idx % 8 === 0) {
        const chordRoots = [261.63, 220.0, 174.61, 196.0];
        const bar = Math.floor(idx / 8) % chordRoots.length;
        const root = chordRoots[bar];
        const ratios = [1, 1.25, 1.5];
        ratios.forEach((ratio) => {
          if (!this.ctx || !this.musicGain) return;
          const pad = this.ctx.createOscillator();
          const pg = this.ctx.createGain();
          pad.type = 'sine';
          pad.frequency.setValueAtTime(root * ratio, now);
          pg.gain.setValueAtTime(0.001, now);
          pg.gain.linearRampToValueAtTime(0.06, now + 0.35);
          pg.gain.exponentialRampToValueAtTime(0.001, now + 1.95);
          pad.connect(pg);
          pg.connect(this.musicGain);
          pad.start(now);
          pad.stop(now + 2.0);
        });
      }

      this.musicStep++;
    };

    playStep();
    this.musicTimer = window.setInterval(playStep, stepMs);
  }

  private stopMusicLoop(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private getSfxTarget(): AudioNode | null {
    const ctx = this.ensureContext(false);
    if (!ctx || !this.sfxGain) return null;
    return this.sfxGain;
  }

  public playShoot(isSpecial = false): void {
    const dest = this.getSfxTarget();
    const ctx = this.ctx;
    if (!dest || !ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isSpecial ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isSpecial ? 290 : 230, now);
    osc.frequency.exponentialRampToValueAtTime(isSpecial ? 780 : 540, now + 0.085);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playBounce(): void {
    const dest = this.getSfxTarget();
    const ctx = this.ctx;
    if (!dest || !ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.065);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playSnap(): void {
    const dest = this.getSfxTarget();
    const ctx = this.ctx;
    if (!dest || !ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.exponentialRampToValueAtTime(115, now + 0.055);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playPop(comboStep = 0, clusterSize = 3): void {
    const dest = this.getSfxTarget();
    const ctx = this.ctx;
    if (!dest || !ctx) return;
    const now = ctx.currentTime;
    const count = Math.min(clusterSize, 6);

    for (let i = 0; i < count; i++) {
      const t = now + i * 0.032;
      const freq = PENTATONIC[(comboStep + i) % PENTATONIC.length];

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 0.85, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.42, t + 0.048);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.095);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.1);
    }
  }

  public playDropScore(index = 0): void {
    const dest = this.getSfxTarget();
    const ctx = this.ctx;
    if (!dest || !ctx) return;
    const now = ctx.currentTime;
    const freq = PENTATONIC[(index + 2) % PENTATONIC.length] * 1.25;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.15, now + 0.09);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playSwap(): void {
    const dest = this.getSfxTarget();
    const ctx = this.ctx;
    if (!dest || !ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.07);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.07, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playExplosion(): void {
    const dest = this.getSfxTarget();
    const ctx = this.ctx;
    if (!dest || !ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.34);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(90, now + 0.34);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.38);

    const bufferSize = Math.floor(ctx.sampleRate * 0.25);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.8);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const nFilter = ctx.createBiquadFilter();
    nFilter.type = 'bandpass';
    nFilter.frequency.setValueAtTime(420, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.18, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    noise.connect(nFilter);
    nFilter.connect(nGain);
    nGain.connect(dest);
    noise.start(now);
  }

  public playRainbow(): void {
    const dest = this.getSfxTarget();
    const ctx = this.ctx;
    if (!dest || !ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((freq, i) => {
      const t = now + i * 0.04;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.1, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  }

  public playPushRow(): void {
    const dest = this.getSfxTarget();
    const ctx = this.ctx;
    if (!dest || !ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.22);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playWin(): void {
    const dest = this.getSfxTarget();
    const ctx = this.ctx;
    if (!dest || !ctx) return;
    const now = ctx.currentTime;
    const melody = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5];
    const times = [0, 0.09, 0.18, 0.28, 0.42, 0.54];
    melody.forEach((freq, i) => {
      const t = now + times[i];
      const dur = i === melody.length - 1 ? 0.5 : 0.16;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.13, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    });
  }

  public playGameOver(): void {
    const dest = this.getSfxTarget();
    const ctx = this.ctx;
    if (!dest || !ctx) return;
    const now = ctx.currentTime;
    const notes = [392.0, 349.23, 329.63, 261.63];
    notes.forEach((freq, i) => {
      const t = now + i * 0.14;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }
}

export const sound = new SoundEngine();
