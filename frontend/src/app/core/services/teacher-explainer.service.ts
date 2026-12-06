import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import {
  TeacherMiniLesson,
  TeacherMiniLessonRequest,
  TeacherMiniLessonStep,
} from '../models/tutor.models';
import { VoiceService } from './voice.service';

@Injectable({
  providedIn: 'root',
})
export class TeacherExplainerService {
  private readonly http = inject(HttpClient);
  private readonly voiceService = inject(VoiceService);

  readonly isOpen = signal<boolean>(false);
  readonly isLoading = signal<boolean>(false);
  readonly lesson = signal<TeacherMiniLesson | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly slowMode = signal<boolean>(false);

  // Slide-by-slide playback state
  readonly currentSlideIndex = signal<number>(0);
  readonly isPlayingSlides = signal<boolean>(false);

  readonly currentStep = computed<TeacherMiniLessonStep | null>(() => {
    const l = this.lesson();
    if (!l || !l.visualSteps?.length) return null;
    return l.visualSteps[this.currentSlideIndex()] || l.visualSteps[0];
  });

  readonly currentTopicHint = computed<string>(() => {
    return this.lastRequest
      ? `${this.lastRequest.topicTitle} ${this.lastRequest.contextText}`
      : this.lesson()?.lessonTitle || '';
  });

  private lastRequest: TeacherMiniLessonRequest | null = null;
  private activeSub: Subscription | null = null;
  private readonly lessonCache = new Map<string, TeacherMiniLesson>();

  openLesson(request: TeacherMiniLessonRequest): void {
    this.lastRequest = { ...request, simpler: Boolean(request.simpler) };
    this.isOpen.set(true);
    this.errorMessage.set(null);
    this.stopSpeaking();
    this.currentSlideIndex.set(0);

    const cacheKey = this.buildCacheKey(this.lastRequest);
    const cached = this.lessonCache.get(cacheKey);
    if (cached) {
      this.isLoading.set(false);
      this.lesson.set(cached);
      this.playSlidesFrom(0);
      return;
    }

    if (this.activeSub) {
      this.activeSub.unsubscribe();
    }

    this.isLoading.set(true);
    this.lesson.set(null);

    this.activeSub = this.http
      .post<TeacherMiniLesson>('/api/tutor/explain-before', this.lastRequest)
      .subscribe({
        next: (res) => {
          this.isLoading.set(false);
          this.lesson.set(res);
          this.lessonCache.set(cacheKey, res);
          this.playSlidesFrom(0);
        },
        error: (err) => {
          this.isLoading.set(false);
          this.errorMessage.set(
            err?.error?.error ||
              'Professor Owl could not prepare the mini-lesson right now. Please try again!'
          );
        },
      });
  }

  explainSimpler(): void {
    if (!this.lastRequest || this.isLoading()) return;
    this.openLesson({ ...this.lastRequest, simpler: true });
  }

  replayLesson(): void {
    this.playSlidesFrom(this.currentSlideIndex());
  }

  playSlidesFrom(startIndex = 0): void {
    const current = this.lesson();
    if (!current) return;

    const steps = current.visualSteps || [];
    if (steps.length === 0) {
      this.speakFullScript(current);
      return;
    }

    const safeIdx = Math.max(0, Math.min(steps.length - 1, startIndex));
    this.currentSlideIndex.set(safeIdx);
    this.isPlayingSlides.set(true);
    this.playSlideAt(safeIdx);
  }

  goToSlide(index: number): void {
    const steps = this.lesson()?.visualSteps || [];
    if (index < 0 || index >= steps.length) return;
    const wasPlaying = this.isPlayingSlides();
    this.stopSpeaking();
    this.currentSlideIndex.set(index);
    if (wasPlaying) {
      this.playSlidesFrom(index);
    }
  }

  stopSpeaking(): void {
    this.isPlayingSlides.set(false);
    this.voiceService.stop();
  }

  toggleSlowMode(): void {
    const next = !this.slowMode();
    this.slowMode.set(next);
    const nextRate = next ? 0.84 : 0.95;
    if (this.voiceService.isSpeaking()) {
      this.voiceService.setPlaybackRate(nextRate);
    }
  }

  close(): void {
    if (this.activeSub) {
      this.activeSub.unsubscribe();
      this.activeSub = null;
    }
    this.stopSpeaking();
    this.isOpen.set(false);
    this.isLoading.set(false);
  }

  private playSlideAt(index: number): void {
    const current = this.lesson();
    const steps = current?.visualSteps || [];
    const step = steps[index];
    if (!current || !step || !this.isPlayingSlides()) {
      this.isPlayingSlides.set(false);
      return;
    }

    this.currentSlideIndex.set(index);
    const rate = this.slowMode() ? 0.84 : 0.95;
    const spokenText =
      step.stepNarration?.trim() || `${step.heading}. ${step.detail}`;

    this.voiceService.speak(
      spokenText,
      () => {
        if (!this.isPlayingSlides()) return;
        const nextIdx = index + 1;
        if (nextIdx < steps.length) {
          setTimeout(() => {
            if (this.isPlayingSlides()) {
              this.playSlideAt(nextIdx);
            }
          }, 420);
        } else {
          this.isPlayingSlides.set(false);
        }
      },
      { style: 'teacher', playbackRate: rate }
    );
  }

  private speakFullScript(lesson: TeacherMiniLesson): void {
    const rate = this.slowMode() ? 0.84 : 0.95;
    this.voiceService.speak(lesson.teacherVoiceScript, undefined, {
      style: 'teacher',
      playbackRate: rate,
    });
  }

  private buildCacheKey(req: TeacherMiniLessonRequest): string {
    return [
      req.studentId,
      req.mode,
      req.gradeLevel ?? '',
      req.simpler ? 'simple' : 'std',
      req.topicTitle,
      req.contextText.slice(0, 120),
    ].join('|');
  }
}
