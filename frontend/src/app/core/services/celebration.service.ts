import { Injectable, inject, signal } from '@angular/core';
import { VoiceService } from './voice.service';

export interface ActiveCelebration {
  id: number;
  title: string;
  subtitle: string;
  emoji: string;
  bigBurst: boolean;
}

const QUICK_PRAISE_POOL = [
  { title: 'Great Job!', spoken: 'Great job!' },
  { title: 'Hoo-hoo! Awesome!', spoken: 'Hoo-hoo! Awesome work!' },
  { title: 'Way to Go!', spoken: 'Way to go, superstar!' },
  { title: 'You Nailed It!', spoken: 'You nailed it!' },
  { title: 'Fantastic Thinking!', spoken: 'Fantastic thinking!' },
  { title: 'Brilliant Job!', spoken: 'Brilliant job!' },
];

@Injectable({
  providedIn: 'root',
})
export class CelebrationService {
  private readonly voiceService = inject(VoiceService);

  readonly activeCelebration = signal<ActiveCelebration | null>(null);

  private dismissTimer: ReturnType<typeof setTimeout> | null = null;
  private praiseCursor = 0;
  private sequenceId = 0;
  private audioCtx: AudioContext | null = null;

  /**
   * Snappy celebration for individual correct answers (Math Fluency, Spelling Bee, Fraction Match).
   * Uses a rotating cached ElevenLabs praise pool so repeat plays cost zero credits.
   */
  celebrateQuickWin(subtitle = 'Keep up the awesome work!', speakPhrase?: string): void {
    const picked = QUICK_PRAISE_POOL[this.praiseCursor % QUICK_PRAISE_POOL.length];
    this.praiseCursor++;

    this.playSparkleChime();
    this.showBanner({
      title: picked.title,
      subtitle,
      emoji: '🌟',
      bigBurst: false,
    });

    this.voiceService.speak(speakPhrase || picked.spoken, undefined, { respectMute: true });
  }

  /**
   * Big milestone celebration (Twin Problem solved, Quest completed, Story Quiz / Read-Aloud, Shop Unlock).
   */
  celebrateBigWin(params: {
    title: string;
    subtitle: string;
    spokenPhrase: string;
    emoji?: string;
  }): void {
    this.playFanfareChime();
    this.showBanner({
      title: params.title,
      subtitle: params.subtitle,
      emoji: params.emoji || '🎉',
      bigBurst: true,
    });

    // Short 180ms beat so the cheerful fanfare chime rings cleanly before Tutor Balal speaks
    setTimeout(() => {
      this.voiceService.speak(params.spokenPhrase, undefined, { respectMute: true });
    }, 180);
  }

  private showBanner(data: Omit<ActiveCelebration, 'id'>): void {
    if (this.dismissTimer) {
      clearTimeout(this.dismissTimer);
    }

    const id = ++this.sequenceId;
    this.activeCelebration.set({ id, ...data });

    this.dismissTimer = setTimeout(() => {
      if (this.activeCelebration()?.id === id) {
        this.activeCelebration.set(null);
      }
    }, data.bigBurst ? 3600 : 2400);
  }

  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined' || this.voiceService.soundMuted()) return null;
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    if (!this.audioCtx) {
      this.audioCtx = new Ctx();
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  private playToneSequence(notes: Array<{ freq: number; delay: number; dur: number; gain: number }>): void {
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(note.freq, now + note.delay);

      gainNode.gain.setValueAtTime(0.001, now + note.delay);
      gainNode.gain.exponentialRampToValueAtTime(note.gain, now + note.delay + 0.02);
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + note.delay + note.dur);

      osc.connect(gainNode);
      gainNode.connect(ctx.destination);
      osc.start(now + note.delay);
      osc.stop(now + note.delay + note.dur + 0.02);
    }
  }

  playSparkleChime(): void {
    this.playToneSequence([
      { freq: 659.25, delay: 0, dur: 0.16, gain: 0.14 }, // E5
      { freq: 880.0, delay: 0.09, dur: 0.24, gain: 0.16 }, // A5
    ]);
  }

  playFanfareChime(): void {
    this.playToneSequence([
      { freq: 523.25, delay: 0, dur: 0.14, gain: 0.14 }, // C5
      { freq: 659.25, delay: 0.09, dur: 0.14, gain: 0.15 }, // E5
      { freq: 783.99, delay: 0.18, dur: 0.16, gain: 0.16 }, // G5
      { freq: 1046.5, delay: 0.27, dur: 0.34, gain: 0.18 }, // C6
    ]);
  }

  /**
   * Zero-cost synthesized Web Audio sound effects when a child test-drives cars,
   * launches rockets, activates toys, or pets their sidekick in the Star Shop!
   */
  playShopToySound(
    sfxType:
      | 'vroom'
      | 'siren'
      | 'rocket'
      | 'arcade'
      | 'guitar'
      | 'roar'
      | 'bounce'
      | 'pet'
      | 'sparkle' = 'sparkle'
  ): void {
    const ctx = this.getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const sweep = (
      type: OscillatorType,
      startFreq: number,
      endFreq: number,
      delay: number,
      dur: number,
      gain: number
    ) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(startFreq, now + delay);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + delay + dur);
      g.gain.setValueAtTime(0.001, now + delay);
      g.gain.exponentialRampToValueAtTime(gain, now + delay + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    };

    switch (sfxType) {
      case 'vroom':
        // Double race-car engine rev!
        sweep('sawtooth', 95, 240, 0, 0.22, 0.11);
        sweep('sawtooth', 130, 380, 0.2, 0.32, 0.13);
        break;
      case 'siren':
        // Friendly rescue wee-woo!
        sweep('triangle', 520, 880, 0, 0.2, 0.14);
        sweep('triangle', 880, 520, 0.2, 0.2, 0.14);
        sweep('triangle', 520, 880, 0.4, 0.22, 0.14);
        break;
      case 'rocket':
        // Rising turbo thrust whoosh + star ping
        sweep('sawtooth', 110, 740, 0, 0.44, 0.12);
        this.playToneSequence([{ freq: 1174.66, delay: 0.36, dur: 0.22, gain: 0.14 }]);
        break;
      case 'arcade':
        // 8-bit retro arcade power-up arpeggio
        this.playToneSequence([
          { freq: 440, delay: 0, dur: 0.09, gain: 0.13 },
          { freq: 554.37, delay: 0.07, dur: 0.09, gain: 0.13 },
          { freq: 659.25, delay: 0.14, dur: 0.09, gain: 0.14 },
          { freq: 880, delay: 0.21, dur: 0.18, gain: 0.16 },
        ]);
        break;
      case 'guitar':
        // Electric rock power chord!
        sweep('sawtooth', 196, 194, 0, 0.45, 0.1);
        sweep('sawtooth', 293.66, 291, 0.02, 0.45, 0.1);
        sweep('sawtooth', 392, 389, 0.04, 0.48, 0.11);
        break;
      case 'roar':
        // Friendly dino / dragon rumble + chirp
        sweep('sawtooth', 185, 72, 0, 0.42, 0.13);
        sweep('triangle', 310, 140, 0.08, 0.36, 0.11);
        break;
      case 'bounce':
        // Cartoon spring boing!
        sweep('sine', 240, 680, 0, 0.22, 0.16);
        sweep('sine', 340, 780, 0.18, 0.18, 0.13);
        break;
      case 'pet':
        // Happy companion double chirp!
        sweep('sine', 620, 960, 0, 0.12, 0.15);
        sweep('sine', 700, 1120, 0.14, 0.15, 0.16);
        break;
      default:
        this.playSparkleChime();
        break;
    }
  }
}
