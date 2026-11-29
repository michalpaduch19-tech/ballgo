import { WorldId } from '../types/game';

export type SfxType =
  | 'click'
  | 'coin'
  | 'buy'
  | 'equip'
  | 'upgrade'
  | 'boost'
  | 'magnet'
  | 'shield'
  | 'shieldBreak'
  | 'bounce'
  | 'fall'
  | 'victory'
  | 'gameover'
  | 'achievement'
  | 'checkpoint'
  | 'nearMiss'
  | 'fever'
  | 'jump';

export type MusicContext = 'menu' | WorldId;

interface WorldMusicProfile {
  scale: number[]; // Hz
  bpm: number;
  wave: OscillatorType;
  bassHz: number;
}

const MUSIC_PROFILES: Record<MusicContext, WorldMusicProfile> = {
  menu: { scale: [261.63, 329.63, 392.0, 493.88, 523.25], bpm: 92, wave: 'sine', bassHz: 130.81 },
  sky: { scale: [293.66, 369.99, 440.0, 554.37, 587.33], bpm: 108, wave: 'triangle', bassHz: 146.83 },
  neon: { scale: [246.94, 293.66, 369.99, 440.0, 587.33], bpm: 122, wave: 'sawtooth', bassHz: 123.47 },
  lava: { scale: [220.0, 261.63, 311.13, 392.0, 440.0], bpm: 116, wave: 'sawtooth', bassHz: 110.0 },
  ice: { scale: [329.63, 392.0, 493.88, 587.33, 659.25], bpm: 100, wave: 'sine', bassHz: 164.81 },
  space: { scale: [220.0, 277.18, 329.63, 415.3, 493.88], bpm: 96, wave: 'triangle', bassHz: 110.0 },
  nature: { scale: [261.63, 293.66, 329.63, 392.0, 440.0], bpm: 106, wave: 'sine', bassHz: 130.81 },
  candy: { scale: [349.23, 440.0, 523.25, 659.25, 698.46], bpm: 118, wave: 'triangle', bassHz: 174.61 },
  desert: { scale: [246.94, 293.66, 349.23, 440.0, 493.88], bpm: 110, wave: 'triangle', bassHz: 123.47 },
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;

  private musicEnabled = true;
  private sfxEnabled = true;
  private musicVolume = 0.45;
  private sfxVolume = 0.75;
  private ducked = false;

  private currentMusic: MusicContext = 'menu';
  private musicTimer: number | null = null;
  private musicStep = 0;
  private lastSfxTime: Partial<Record<SfxType, number>> = {};

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
        this.sfxGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();
        this.sfxGain.connect(this.ctx.destination);
        this.musicGain.connect(this.ctx.destination);
        this.applyVolumes();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && this.musicEnabled && this.musicTimer === null) {
      this.startMusicLoop();
    }
  }

  public configure(opts: {
    musicEnabled: boolean;
    musicVolume: number;
    sfxEnabled: boolean;
    sfxVolume: number;
  }): void {
    this.musicEnabled = opts.musicEnabled;
    this.musicVolume = opts.musicVolume;
    this.sfxEnabled = opts.sfxEnabled;
    this.sfxVolume = opts.sfxVolume;
    this.applyVolumes();

    if (!this.musicEnabled) {
      this.stopMusicLoop();
    } else if (this.ctx && this.musicTimer === null) {
      this.startMusicLoop();
    }
  }

  public setDucked(ducked: boolean): void {
    this.ducked = ducked;
    this.applyVolumes();
  }

  public setMusicContext(context: MusicContext): void {
    if (this.currentMusic === context) return;
    this.currentMusic = context;
    this.musicStep = 0;
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.sfxGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const sfxTarget = this.sfxEnabled ? this.sfxVolume : 0;
    const musicTarget = this.musicEnabled ? this.musicVolume * (this.ducked ? 0.25 : 1) * 0.24 : 0;
    this.sfxGain.gain.setTargetAtTime(sfxTarget, now, 0.04);
    this.musicGain.gain.setTargetAtTime(musicTarget, now, 0.08);
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null || !this.musicEnabled) return;
    const tick = () => {
      if (!this.musicEnabled) {
        this.musicTimer = null;
        return;
      }
      const profile = MUSIC_PROFILES[this.currentMusic];
      const stepMs = (60 / profile.bpm / 2) * 1000;
      this.playMusicNote(profile);
      this.musicStep = (this.musicStep + 1) % 16;
      this.musicTimer = window.setTimeout(tick, stepMs);
    };
    this.musicTimer = window.setTimeout(tick, 180);
  }

  private stopMusicLoop(): void {
    if (this.musicTimer !== null) {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playMusicNote(profile: WorldMusicProfile): void {
    if (!this.ctx || !this.musicGain || this.ctx.state !== 'running' || !this.musicEnabled) return;

    const now = this.ctx.currentTime;
    const pattern = [0, 2, 1, 3, 2, 4, 3, 1, 0, 3, 2, 4, 1, 2, 3, 4];
    const noteIdx = pattern[this.musicStep % pattern.length];
    const freq = profile.scale[noteIdx % profile.scale.length];

    // Gentle melodic arp note
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = profile.wave;
    osc.frequency.setValueAtTime(freq, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(profile.wave === 'sawtooth' ? 950 : 1600, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.14, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);

    osc.start(now);
    osc.stop(now + 0.3);

    // Subtle bass pulse on downbeats
    if (this.musicStep % 4 === 0) {
      const bass = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      bass.type = 'sine';
      bass.frequency.setValueAtTime(
        this.musicStep % 8 === 0 ? profile.bassHz : profile.bassHz * 1.122,
        now,
      );
      bGain.gain.setValueAtTime(0.001, now);
      bGain.gain.exponentialRampToValueAtTime(0.22, now + 0.04);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

      bass.connect(bGain);
      bGain.connect(this.musicGain);
      bass.start(now);
      bass.stop(now + 0.5);
    }
  }

  public playCoin(comboCount = 1): void {
    if (!this.sfxEnabled) return;
    const nowMs = performance.now();
    if (this.lastSfxTime.coin && nowMs - this.lastSfxTime.coin < 45) return;
    this.lastSfxTime.coin = nowMs;

    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const scaleSteps = [1, 1.06, 1.122, 1.25, 1.335, 1.414, 1.5, 1.587];
    const mul = scaleSteps[Math.min(scaleSteps.length - 1, Math.max(0, comboCount - 1))];
    this.tone(ctx, 987.77 * mul, 1318.51 * mul, 0.12, 'sine', 0.22, now);
    this.tone(ctx, 1318.51 * mul, 1567.98 * mul, 0.13, 'triangle', 0.14, now + 0.042);
  }

  public play(type: SfxType): void {
    if (!this.sfxEnabled) return;
    const nowMs = performance.now();
    const minInterval = type === 'coin' ? 45 : 65;
    if (this.lastSfxTime[type] && nowMs - this.lastSfxTime[type]! < minInterval) {
      return;
    }
    this.lastSfxTime[type] = nowMs;

    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    switch (type) {
      case 'click':
        this.tone(ctx, 560, 420, 0.06, 'sine', 0.16, now);
        break;
      case 'coin':
        this.tone(ctx, 987.77, 1318.51, 0.13, 'sine', 0.22, now);
        this.tone(ctx, 1318.51, 1567.98, 0.14, 'triangle', 0.14, now + 0.045);
        break;
      case 'buy':
        this.tone(ctx, 523.25, 659.25, 0.12, 'triangle', 0.2, now);
        this.tone(ctx, 659.25, 783.99, 0.14, 'triangle', 0.2, now + 0.07);
        this.tone(ctx, 783.99, 1046.5, 0.22, 'sine', 0.22, now + 0.14);
        break;
      case 'equip':
        this.tone(ctx, 440, 660, 0.1, 'sine', 0.18, now);
        break;
      case 'upgrade':
        this.tone(ctx, 440, 554.37, 0.1, 'triangle', 0.2, now);
        this.tone(ctx, 554.37, 880, 0.2, 'sine', 0.24, now + 0.08);
        break;
      case 'boost':
        this.tone(ctx, 260, 820, 0.28, 'sawtooth', 0.16, now);
        break;
      case 'magnet':
        this.tone(ctx, 360, 580, 0.18, 'sine', 0.18, now);
        this.tone(ctx, 580, 720, 0.16, 'triangle', 0.14, now + 0.09);
        break;
      case 'shield':
        this.tone(ctx, 320, 640, 0.2, 'sine', 0.2, now);
        break;
      case 'shieldBreak':
        this.tone(ctx, 480, 140, 0.24, 'sawtooth', 0.22, now);
        break;
      case 'bounce':
        this.tone(ctx, 240, 560, 0.18, 'sine', 0.24, now);
        break;
      case 'fall':
        this.tone(ctx, 380, 110, 0.42, 'triangle', 0.24, now);
        break;
      case 'gameover':
        this.tone(ctx, 330, 260, 0.2, 'triangle', 0.2, now);
        this.tone(ctx, 260, 175, 0.35, 'triangle', 0.22, now + 0.18);
        break;
      case 'victory':
        this.tone(ctx, 523.25, 523.25, 0.12, 'triangle', 0.2, now);
        this.tone(ctx, 659.25, 659.25, 0.12, 'triangle', 0.2, now + 0.1);
        this.tone(ctx, 783.99, 783.99, 0.14, 'triangle', 0.22, now + 0.2);
        this.tone(ctx, 1046.5, 1046.5, 0.36, 'sine', 0.26, now + 0.3);
        break;
      case 'achievement':
        this.tone(ctx, 587.33, 880, 0.15, 'sine', 0.22, now);
        this.tone(ctx, 880, 1174.66, 0.25, 'triangle', 0.22, now + 0.1);
        break;
      case 'checkpoint':
        this.tone(ctx, 440, 659.25, 0.12, 'triangle', 0.2, now);
        this.tone(ctx, 659.25, 880, 0.18, 'sine', 0.22, now + 0.08);
        break;
      case 'nearMiss':
        this.tone(ctx, 520, 920, 0.11, 'sine', 0.18, now);
        this.tone(ctx, 780, 1240, 0.1, 'triangle', 0.12, now + 0.03);
        break;
      case 'fever':
        this.tone(ctx, 523.25, 659.25, 0.12, 'triangle', 0.2, now);
        this.tone(ctx, 659.25, 783.99, 0.14, 'triangle', 0.22, now + 0.06);
        this.tone(ctx, 783.99, 1046.5, 0.24, 'sine', 0.24, now + 0.12);
        break;
      case 'jump':
        this.tone(ctx, 270, 620, 0.16, 'sine', 0.22, now);
        this.tone(ctx, 420, 780, 0.12, 'triangle', 0.12, now + 0.025);
        break;
    }
  }

  private tone(
    ctx: AudioContext,
    startFreq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    peakGain: number,
    startTime: number,
  ): void {
    if (!this.sfxGain) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    if (startFreq !== endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    }

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.exponentialRampToValueAtTime(peakGain, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }
}

export const soundEngine = new SoundEngine();

export function triggerHaptic(enabled: boolean, pattern: number | number[] = 14): void {
  if (!enabled || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // ignore unsupported browsers
  }
}
