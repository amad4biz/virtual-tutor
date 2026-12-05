import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Subscription } from 'rxjs';

const MAX_CLIENT_CACHE = 60;
const SOUND_MUTE_STORAGE_KEY = 'professor_owl_sound_muted';

export interface SpeakOptions {
  /** When true, skips playback if the user muted automatic celebration voices. */
  respectMute?: boolean;
  /** 'teacher' uses calmer, steadier ElevenLabs settings for mini-lessons. */
  style?: 'normal' | 'teacher';
  /** Audio playback speed (e.g., 0.94 calm teacher, 0.84 extra-slow). */
  playbackRate?: number;
}

@Injectable({
  providedIn: 'root',
})
export class VoiceService {
  private readonly http = inject(HttpClient);

  readonly isSpeaking = signal<boolean>(false);
  readonly isLoadingAudio = signal<boolean>(false);
  readonly soundMuted = signal<boolean>(this.readStoredMute());

  private currentAudio: HTMLAudioElement | null = null;
  private activeRequest: Subscription | null = null;
  private readonly blobUrlCache = new Map<string, string>();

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
    if (this.currentAudio) {
      this.currentAudio.playbackRate = clamped;
    }
  }

  /**
   * Speaks text using Professor Owl's ElevenLabs voice (/api/tts/speak with server + client caching),
   * gracefully falling back to Web Speech API if offline or out of ElevenLabs credits.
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

    const cachedUrl = this.blobUrlCache.get(cacheKey);
    if (cachedUrl) {
      this.playAudioUrl(cachedUrl, clean, rate, onEnd);
      return;
    }

    this.isLoadingAudio.set(true);
    this.activeRequest = this.http
      .post('/api/tts/speak', { text: clean, style }, { responseType: 'blob' })
      .subscribe({
        next: (blob) => {
          this.isLoadingAudio.set(false);
          const url = URL.createObjectURL(blob);
          this.cacheUrl(cacheKey, url);
          this.playAudioUrl(url, clean, rate, onEnd);
        },
        error: () => {
          this.isLoadingAudio.set(false);
          this.speakWithBrowserFallback(clean, rate, onEnd);
        },
      });
  }

  stop(): void {
    if (this.activeRequest) {
      this.activeRequest.unsubscribe();
      this.activeRequest = null;
    }
    this.isLoadingAudio.set(false);

    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio.currentTime = 0;
      this.currentAudio = null;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    this.isSpeaking.set(false);
  }

  private playAudioUrl(
    url: string,
    fallbackText: string,
    playbackRate: number,
    onEnd?: () => void
  ): void {
    const audio = new Audio(url);
    audio.playbackRate = Math.max(0.7, Math.min(1.25, playbackRate));
    this.currentAudio = audio;
    this.isSpeaking.set(true);

    audio.onended = () => {
      if (this.currentAudio === audio) {
        this.currentAudio = null;
        this.isSpeaking.set(false);
      }
      onEnd?.();
    };

    audio.onerror = () => {
      if (this.currentAudio === audio) {
        this.currentAudio = null;
      }
      this.speakWithBrowserFallback(fallbackText, playbackRate, onEnd);
    };

    audio.play().catch(() => {
      this.speakWithBrowserFallback(fallbackText, playbackRate, onEnd);
    });
  }

  private speakWithBrowserFallback(
    text: string,
    playbackRate: number,
    onEnd?: () => void
  ): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.isSpeaking.set(false);
      onEnd?.();
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = Math.max(0.75, Math.min(1.1, playbackRate * 0.92));
    utterance.pitch = 1.04;
    utterance.onend = () => {
      this.isSpeaking.set(false);
      onEnd?.();
    };
    utterance.onerror = () => {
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
