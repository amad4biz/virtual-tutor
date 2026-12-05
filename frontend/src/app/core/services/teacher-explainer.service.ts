import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { TeacherMiniLesson, TeacherMiniLessonRequest } from '../models/tutor.models';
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

  private lastRequest: TeacherMiniLessonRequest | null = null;
  private activeSub: Subscription | null = null;
  private readonly lessonCache = new Map<string, TeacherMiniLesson>();

  openLesson(request: TeacherMiniLessonRequest): void {
    this.lastRequest = { ...request, simpler: Boolean(request.simpler) };
    this.isOpen.set(true);
    this.errorMessage.set(null);
    this.voiceService.stop();

    const cacheKey = this.buildCacheKey(this.lastRequest);
    const cached = this.lessonCache.get(cacheKey);
    if (cached) {
      this.isLoading.set(false);
      this.lesson.set(cached);
      this.speakLesson(cached);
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
          this.speakLesson(res);
        },
        error: (err) => {
          this.isLoading.set(false);
          this.errorMessage.set(
            err?.error?.error || 'Professor Owl could not prepare the mini-lesson right now. Please try again!'
          );
        },
      });
  }

  explainSimpler(): void {
    if (!this.lastRequest || this.isLoading()) return;
    this.openLesson({ ...this.lastRequest, simpler: true });
  }

  replayLesson(): void {
    const current = this.lesson();
    if (!current) return;
    this.speakLesson(current);
  }

  stopSpeaking(): void {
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
    this.voiceService.stop();
    this.isOpen.set(false);
    this.isLoading.set(false);
  }

  private speakLesson(lesson: TeacherMiniLesson): void {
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
