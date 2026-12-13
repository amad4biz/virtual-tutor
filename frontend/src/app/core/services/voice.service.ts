import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Subscription, retry, throwError, timer } from 'rxjs';

const MAX_CLIENT_CACHE = 80;
const SOUND_MUTE_STORAGE_KEY = 'professor_owl_sound_muted';

// Minimal 44-byte silent WAV data URI used once during a user tap to unlock HTMLAudioElement
// so async ElevenLabs MP3 responses and chained story sentences never hit autoplay NotAllowedError.
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

const TTS_RETRY_CONFIG = {
  count: 1,
  delay: (err: unknown) => {
    if (err instanceof HttpErrorResponse && err.status >= 400 && err.status < 500) {
      return throwError(() => err);
    }
    return timer(650);
  },
};

export interface SpeakOptions {
  /** When true, skips playback if the user muted automatic celebration voices. */
  respectMute?: boolean;
  /** 'teacher' uses calmer, steadier ElevenLabs settings for mini-lessons. */
  style?: 'normal' | 'teacher';
  /** Audio playback speed (e.g., 0.94 calm teacher, 0.84 extra-slow). */
  playbackRate?: number;
}

export type VoiceFallbackReason =
  | null
  | 'api_error'
  | 'quota_limit'
  | 'disabled'
  | 'autoplay_blocked'
  | 'decode_error';

@Injectable({
  providedIn: 'root',
})
export class VoiceService {
  private readonly http = inject(HttpClient);

  readonly isSpeaking = signal<boolean>(false);
  readonly isLoadingAudio = signal<boolean>(false);
  readonly soundMuted = signal<boolean>(this.readStoredMute());
  readonly lastFallbackReason = signal<VoiceFallbackReason>(null);

  private sharedAudio: HTMLAudioElement | null = null;
  private audioUnlocked = false;
  private playSeq = 0;
  private activeRequest: Subscription | null = null;
  private readonly blobUrlCache = new Map<string, string>();
  private readonly inFlightPrefetches = new Set<string>();

  private readStoredMute(): boolean {
    try {
      return localStorage.getItem(SOUND_MUTE_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  }

  toggleMute(): void {
    const next = !this.soundMuted();
    this.soundMuted.set(next);
    if (next) {
      this.stop();
    }
    try {
      localStorage.setItem(SOUND_MUTE_STORAGE_KEY, String(next));
    } catch {
      // Ignore storage errors
    }
  }

  /**
   * Adjust playback speed on currently playing audio without restarting the clip.
   */
  setPlaybackRate(rate: number): void {
    const clamped = Math.max(0.7, Math.min(1.25, rate));
    if (this.sharedAudio) {
      this.sharedAudio.playbackRate = clamped;
    }
  }

  /**
   * Pre-fetches an upcoming sentence into the client blob cache so chained story playback
   * transitions smoothly without dead gaps or autoplay gesture expiration.
   */
  prefetch(text: string, options?: Pick<SpeakOptions, 'style'>): void {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (!clean) return;

    const style = options?.style === 'teacher' ? 'teacher' : 'normal';
    const cacheKey = `${style}:${clean}`;
    if (this.blobUrlCache.has(cacheKey) || this.inFlightPrefetches.has(cacheKey)) {
      return;
    }

    this.inFlightPrefetches.add(cacheKey);
    this.http
      .post('/api/tts/speak', { text: clean, style }, { responseType: 'blob' })
      .pipe(retry(TTS_RETRY_CONFIG))
      .subscribe({
        next: (blob) => {
          this.inFlightPrefetches.delete(cacheKey);
          if (blob && blob.size > 0 && !this.blobUrlCache.has(cacheKey)) {
            this.cacheUrl(cacheKey, URL.createObjectURL(blob));
          }
        },
        error: () => {
          this.inFlightPrefetches.delete(cacheKey);
        },
      });
  }

  /**
   * Speaks text using Tutor Balal's ElevenLabs voice (/api/tts/speak with server + client caching),
   * gracefully falling back to a natural Web Speech API voice if offline or disabled.
   */
  speak(text: string, onEnd?: () => void, options?: SpeakOptions): void {
    if (options?.respectMute && this.soundMuted()) {
      onEnd?.();
      return;
    }

    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (!clean) return;

    const style = options?.style === 'teacher' ? 'teacher' : 'normal';
    const rate = options?.playbackRate ?? (style === 'teacher' ? 0.95 : 1.0);
    const cacheKey = `${style}:${clean}`;

    this.stop();
    const seq = ++this.playSeq;
    this.unlockSharedAudioOnGesture();

    const cachedUrl = this.blobUrlCache.get(cacheKey);
    if (cachedUrl) {
      this.playAudioUrl(cachedUrl, clean, rate, seq, onEnd);
      return;
    }

    this.isLoadingAudio.set(true);
    this.activeRequest = this.http
      .post('/api/tts/speak', { text: clean, style }, { responseType: 'blob' })
      .pipe(retry(TTS_RETRY_CONFIG))
      .subscribe({
        next: (blob) => {
          if (seq !== this.playSeq) return;
          this.isLoadingAudio.set(false);
          if (!blob || blob.size === 0) {
            this.recordFallback('decode_error');
            this.speakWithBrowserFallback(clean, rate, seq, onEnd);
            return;
          }
          const url = URL.createObjectURL(blob);
          this.cacheUrl(cacheKey, url);
          this.playAudioUrl(url, clean, rate, seq, onEnd);
        },
        error: (err) => {
          if (seq !== this.playSeq) return;
          this.isLoadingAudio.set(false);
          const reason = this.classifyHttpFallback(err);
          this.recordFallback(reason, err);
          this.speakWithBrowserFallback(clean, rate, seq, onEnd);
        },
      });
  }

  stop(): void {
    this.playSeq += 1;
    if (this.activeRequest) {
      this.activeRequest.unsubscribe();
      this.activeRequest = null;
    }
    this.isLoadingAudio.set(false);

    if (this.sharedAudio) {
      this.sharedAudio.onended = null;
      this.sharedAudio.onerror = null;
      this.sharedAudio.pause();
      try {
        this.sharedAudio.currentTime = 0;
      } catch {
        // Ignore if no media loaded yet
      }
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    this.isSpeaking.set(false);
  }

  private getOrCreateSharedAudio(): HTMLAudioElement | null {
    if (typeof Audio === 'undefined') return null;
    if (!this.sharedAudio) {
      this.sharedAudio = new Audio();
      this.sharedAudio.preload = 'auto';
    }
    return this.sharedAudio;
  }

  private unlockSharedAudioOnGesture(): void {
    if (this.audioUnlocked) return;
    const audio = this.getOrCreateSharedAudio();
    if (!audio) return;

    try {
      audio.src = SILENT_WAV_DATA_URI;
      audio.muted = true;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            audio.pause();
            audio.muted = false;
            this.audioUnlocked = true;
          })
          .catch(() => {
            audio.muted = false;
          });
      } else {
        audio.muted = false;
        this.audioUnlocked = true;
      }
    } catch {
      audio.muted = false;
    }
  }

  private playAudioUrl(
    url: string,
    fallbackText: string,
    playbackRate: number,
    seq: number,
    onEnd?: () => void
  ): void {
    const audio = this.getOrCreateSharedAudio();
    if (!audio) {
      this.speakWithBrowserFallback(fallbackText, playbackRate, seq, onEnd);
      return;
    }

    audio.onended = null;
    audio.onerror = null;
    audio.muted = false;
    audio.src = url;
    audio.playbackRate = Math.max(0.7, Math.min(1.25, playbackRate));
    this.lastFallbackReason.set(null);
    this.isSpeaking.set(true);

    audio.onended = () => {
      if (seq !== this.playSeq) return;
      this.isSpeaking.set(false);
      onEnd?.();
    };

    audio.onerror = () => {
      if (seq !== this.playSeq) return;
      this.recordFallback('decode_error');
      this.speakWithBrowserFallback(fallbackText, playbackRate, seq, onEnd);
    };

    audio.play().then(
      () => {
        this.audioUnlocked = true;
      },
      (playErr) => {
        if (seq !== this.playSeq) return;
        // AbortError happens when stop()/speak() interrupts an in-flight play — do NOT fall back!
        if (playErr?.name === 'AbortError') return;
        this.recordFallback('autoplay_blocked', playErr);
        this.speakWithBrowserFallback(fallbackText, playbackRate, seq, onEnd);
      }
    );
  }

  private classifyHttpFallback(err: unknown): VoiceFallbackReason {
    if (err instanceof HttpErrorResponse) {
      if (err.status === 402 || err.status === 403) return 'disabled';
      if (err.status === 429) return 'quota_limit';
    }
    return 'api_error';
  }

  private recordFallback(reason: VoiceFallbackReason, detail?: unknown): void {
    this.lastFallbackReason.set(reason);
    console.warn(`[VoiceService] Falling back to browser speech (${reason})`, detail || '');
  }

  private selectBestNaturalVoice(): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    if (voices.length === 0) return null;

    const english = voices.filter((v) => /^en(-|_|$)/i.test(v.lang));
    const pool = english.length > 0 ? english : voices;

    const preferredPatterns = [
      /Natural/i,
      /Google US English/i,
      /Aria|Jenny|Guy|Samantha|Ava|Allison|Serena/i,
      /Microsoft.*Online/i,
      /Google UK English/i,
    ];
    for (const pattern of preferredPatterns) {
      const match = pool.find((v) => pattern.test(v.name));
      if (match) return match;
    }
    return pool.find((v) => /^en-US/i.test(v.lang)) || pool[0] || null;
  }

  private expandIslamicHonorificsForSpeech(text: string): string {
    return String(text || '')
      .replace(/(\S+)\s*ﷺ[’']s\b/g, "$1's, sallallahu alayhi wa sallam,")
      .replace(/ﷺ[’']s\b/g, 'sallallahu alayhi wa sallam')
      .replace(/ﷺ/g, ', sallallahu alayhi wa sallam,')
      .replace(/(\S+)\s*\(\s*A\.?\s*S\.?\s*\)[’']s\b/gi, "$1's, alayhis-salaam,")
      .replace(/\(\s*A\.?\s*S\.?\s*\)/gi, ', alayhis-salaam,')
      .replace(/(\S+)\s*\(\s*R\.?\s*A\.?\s*\)[’']s\b/gi, "$1's, radiyallahu anhu,")
      .replace(/\(\s*R\.?\s*A\.?\s*\)/gi, ', radiyallahu anhu,')
      .replace(/\s+,/g, ',')
      .replace(/,\s*,+/g, ',')
      .replace(/,\s*([.?!;:])/g, '$1')
      .replace(/\s+/g, ' ')
      .replace(/^,\s*/, '')
      .replace(/,\s*$/, '')
      .trim();
  }

  private speakWithBrowserFallback(
    text: string,
    playbackRate: number,
    seq: number,
    onEnd?: () => void
  ): void {
    if (seq !== this.playSeq) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.isSpeaking.set(false);
      onEnd?.();
      return;
    }

    window.speechSynthesis.cancel();
    const spokenText = this.expandIslamicHonorificsForSpeech(text);
    const utterance = new SpeechSynthesisUtterance(spokenText);
    const preferredVoice = this.selectBestNaturalVoice();
    if (preferredVoice) {
      utterance.voice = preferredVoice;
      utterance.lang = preferredVoice.lang;
    }
    utterance.rate = Math.max(0.75, Math.min(1.1, playbackRate * 0.92));
    utterance.pitch = 1.02;
    utterance.onend = () => {
      if (seq !== this.playSeq) return;
      this.isSpeaking.set(false);
      onEnd?.();
    };
    utterance.onerror = () => {
      if (seq !== this.playSeq) return;
      this.isSpeaking.set(false);
      onEnd?.();
    };
    this.isSpeaking.set(true);
    window.speechSynthesis.speak(utterance);
  }

  private cacheUrl(key: string, url: string): void {
    if (this.blobUrlCache.size >= MAX_CLIENT_CACHE) {
      const oldestKey = this.blobUrlCache.keys().next().value;
      if (oldestKey) {
        const oldUrl = this.blobUrlCache.get(oldestKey);
        if (oldUrl) URL.revokeObjectURL(oldUrl);
        this.blobUrlCache.delete(oldestKey);
      }
    }
    this.blobUrlCache.set(key, url);
  }
}
