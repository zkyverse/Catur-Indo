import type { PieceType } from '../game/types';

class ChessAudioEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;
  private noiseBuffer: AudioBuffer | null = null;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    this.unlock();
    if (!this.ctx) return null;
    if (!this.noiseBuffer) {
      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * 0.5);
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    return this.ctx;
  }

  private playWoodTap(
    ctx: AudioContext,
    startTime: number,
    baseFreq: number,
    brightnessFreq: number,
    gainLevel: number,
    decay: number,
  ): void {
    // Low woody body thud
    const osc1 = ctx.createOscillator();
    const g1 = ctx.createGain();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(baseFreq * 1.35, startTime);
    osc1.frequency.exponentialRampToValueAtTime(baseFreq * 0.68, startTime + decay);
    g1.gain.setValueAtTime(0.0001, startTime);
    g1.gain.linearRampToValueAtTime(gainLevel, startTime + 0.004);
    g1.gain.exponentialRampToValueAtTime(0.0001, startTime + decay);
    osc1.connect(g1).connect(ctx.destination);
    osc1.start(startTime);
    osc1.stop(startTime + decay + 0.02);

    // Crisp wood/stone transient click
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(brightnessFreq, startTime);
      filter.Q.setValueAtTime(3.2, startTime);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(gainLevel * 0.55, startTime);
      ng.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.045);
      noise.connect(filter).connect(ng).connect(ctx.destination);
      noise.start(startTime);
      noise.stop(startTime + 0.06);
    }
  }

  private playHarmonicAccent(
    ctx: AudioContext,
    startTime: number,
    freq: number,
    type: OscillatorType,
    gainLevel: number,
    duration: number,
  ): void {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(gainLevel, startTime + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    osc.connect(g).connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  /**
   * Subtle tactile pickup click when selecting a piece, pitched by piece weight.
   */
  public playSelect(piece: PieceType): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const pitchMap: Record<PieceType, number> = {
      p: 520,
      n: 430,
      b: 470,
      r: 310,
      q: 380,
      k: 270,
    };
    this.playWoodTap(ctx, now, pitchMap[piece], pitchMap[piece] * 3.1, 0.14, 0.045);
  }

  /**
   * Realistic per-piece placement sound on board.
   */
  public playMove(piece: PieceType, isCastle?: 'k' | 'q'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const pitchJitter = 0.96 + Math.random() * 0.08;

    if (isCastle) {
      // King thud followed rapidly by heavy Rook slide + thud
      this.playWoodTap(ctx, now, 130 * pitchJitter, 950, 0.28, 0.11);
      this.playHarmonicAccent(ctx, now, 260, 'sine', 0.06, 0.14);
      this.playWoodTap(ctx, now + 0.095, 110 * pitchJitter, 720, 0.32, 0.13);
      return;
    }

    switch (piece) {
      case 'p': {
        // Light, crisp boxwood pawn tap
        this.playWoodTap(ctx, now, 260 * pitchJitter, 1450, 0.24, 0.07);
        break;
      }
      case 'n': {
        // Distinct knight double-hoof clip-clop cadence
        this.playWoodTap(ctx, now, 210 * pitchJitter, 1180, 0.19, 0.065);
        this.playWoodTap(ctx, now + 0.055, 255 * pitchJitter, 1320, 0.26, 0.085);
        break;
      }
      case 'b': {
        // Smooth diagonal stone-on-wood glide + resonant chime
        this.playWoodTap(ctx, now, 225 * pitchJitter, 1650, 0.24, 0.09);
        this.playHarmonicAccent(ctx, now, 540 * pitchJitter, 'sine', 0.055, 0.13);
        break;
      }
      case 'r': {
        // Heavy stone/granite tower impact
        this.playWoodTap(ctx, now, 115 * pitchJitter, 760, 0.34, 0.14);
        this.playHarmonicAccent(ctx, now, 82, 'sine', 0.15, 0.12);
        break;
      }
      case 'q': {
        // Regal ebony + brass shimmer slam
        this.playWoodTap(ctx, now, 165 * pitchJitter, 1350, 0.3, 0.12);
        this.playHarmonicAccent(ctx, now, 495 * pitchJitter, 'triangle', 0.07, 0.18);
        this.playHarmonicAccent(ctx, now + 0.015, 742 * pitchJitter, 'sine', 0.04, 0.16);
        break;
      }
      case 'k': {
        // Deep royal gavel impact with warm crown ring
        this.playWoodTap(ctx, now, 98 * pitchJitter, 680, 0.36, 0.16);
        this.playHarmonicAccent(ctx, now, 196 * pitchJitter, 'sine', 0.11, 0.22);
        break;
      }
    }
  }

  /**
   * Heavy impact + shatter sound when capturing ("ngekil") an enemy piece.
   */
  public playCapture(attacker: PieceType, victim: PieceType): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Heavy impact bass drop
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(165, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.18);
    subGain.gain.setValueAtTime(0.38, now);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    sub.connect(subGain).connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.22);

    // 2. Attacker strike signature
    this.playMove(attacker);

    // 3. Multi-shard wooden/ceramic scatter crackle (victim breaking)
    const victimPitch: Record<PieceType, number> = {
      p: 1900,
      n: 1500,
      b: 1700,
      r: 1050,
      q: 2100,
      k: 1200,
    };
    const centerFreq = victimPitch[victim];

    for (let i = 0; i < 3; i++) {
      const t = now + 0.03 + i * 0.042;
      this.playWoodTap(
        ctx,
        t,
        (260 + i * 75) * (victim === 'r' ? 0.75 : 1),
        centerFreq + i * 260,
        0.16 - i * 0.03,
        0.06,
      );
    }
  }

  public playCheck(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playHarmonicAccent(ctx, now, 587.33, 'triangle', 0.14, 0.28);
    this.playHarmonicAccent(ctx, now + 0.06, 880, 'sine', 0.16, 0.36);
  }

  public playGameOver(outcome: 'win' | 'loss' | 'draw'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (outcome === 'win') {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        this.playHarmonicAccent(ctx, now + idx * 0.09, freq, 'triangle', 0.15, 0.45);
      });
    } else if (outcome === 'loss') {
      const notes = [329.63, 293.66, 220.0];
      notes.forEach((freq, idx) => {
        this.playHarmonicAccent(ctx, now + idx * 0.14, freq, 'sawtooth', 0.08, 0.4);
      });
    } else {
      this.playHarmonicAccent(ctx, now, 440, 'sine', 0.12, 0.35);
      this.playHarmonicAccent(ctx, now + 0.12, 440, 'sine', 0.1, 0.4);
    }
  }
}

export const chessAudio = new ChessAudioEngine();
