import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Subscription, catchError, interval, of, startWith, switchMap } from 'rxjs';
import {
  BadgeSummary,
  ConceptVideoResponse,
  FlowStoryboardScene,
  VideoStatus,
  formatGradeLabel,
} from '../../core/models/tutor.models';
import { DashboardService } from '../../core/services/dashboard.service';
import { HomeworkUploadService } from '../../core/services/homework-upload.service';
import { MathWorkspaceComponent } from '../../shared/math-workspace/math-workspace.component';

@Component({
  selector: 'app-tutor-session',
  standalone: true,
  imports: [CommonModule, RouterLink, MathWorkspaceComponent],
  templateUrl: './tutor-session.component.html',
  styleUrl: './tutor-session.component.css',
})
export class TutorSessionComponent implements OnInit, OnDestroy {
  private readonly destroyRef = inject(DestroyRef);
  private readonly homeworkService = inject(HomeworkUploadService);
  private readonly dashboardService = inject(DashboardService);

  readonly session = this.homeworkService.activeSession;
  readonly activeStudent = this.dashboardService.activeStudent;

  // Twin Problem interactive quiz state
  readonly selectedChoice = signal<string | null>(null);
  readonly isCorrect = signal<boolean>(false);
  readonly wrongAttemptMessage = signal<string | null>(null);
  readonly revealedHintCount = signal<number>(0);

  // Star reward state
  readonly savingCompletion = signal<boolean>(false);
  readonly starsEarned = signal<number | null>(null);
  readonly newlyUnlockedBadges = signal<BadgeSummary[]>([]);
  readonly completionError = signal<string | null>(null);

  // 4-second video explainer polling state
  readonly videoStatus = signal<VideoStatus>('queued');
  readonly videoUrl = signal<string | null>(null);
  readonly videoFileExists = signal<boolean>(false);
  readonly videoDuration = signal<number | null>(null);
  readonly videoError = signal<string | null>(null);
  readonly storyboard = signal<FlowStoryboardScene[]>([]);
  readonly pollCount = signal<number>(0);
  readonly speakingSceneIndex = signal<number | null>(null);

  private pollingSub: Subscription | null = null;

  readonly visibleHints = computed(() => {
    const current = this.session();
    if (!current) return [];
    return current.socraticHints.slice(0, this.revealedHintCount());
  });

  readonly hasMoreHints = computed(() => {
    const current = this.session();
    if (!current) return false;
    return this.revealedHintCount() < current.socraticHints.length;
  });

  ngOnInit(): void {
    const current = this.session();
    if (!current) return;

    this.videoStatus.set(current.videoStatus);
    this.videoUrl.set(current.videoUrl);
    this.storyboard.set(current.storyboard || []);

    this.startVideoPolling(current.conceptTag);
  }

  ngOnDestroy(): void {
    this.stopVideoPolling();
    this.stopSpeech();
  }

  private startVideoPolling(conceptTag: string): void {
    this.stopVideoPolling();

    // Poll GET /api/concepts/:conceptTag/video immediately and then every 4 seconds
    this.pollingSub = interval(4000)
      .pipe(
        startWith(0),
        switchMap(() =>
          this.homeworkService.pollConceptVideo(conceptTag).pipe(
            catchError(() => of(null))
          )
        ),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((res: ConceptVideoResponse | null) => {
        if (!res) return;
        this.pollCount.update((c) => c + 1);
        this.videoStatus.set(res.videoStatus);
        this.videoUrl.set(res.videoUrl);
        this.videoFileExists.set(Boolean(res.fileExists));
        this.videoDuration.set(res.durationSeconds);
        this.videoError.set(res.lastError);
        if (Array.isArray(res.storyboard) && res.storyboard.length > 0) {
          this.storyboard.set(res.storyboard);
        }

        if (res.videoStatus === 'ready' || res.videoStatus === 'failed') {
          this.stopVideoPolling();
        }
      });
  }

  private stopVideoPolling(): void {
    if (this.pollingSub) {
      this.pollingSub.unsubscribe();
      this.pollingSub = null;
    }
  }

  chooseAnswer(choice: string): void {
    const current = this.session();
    if (!current || this.isCorrect()) return;

    this.selectedChoice.set(choice);

    if (choice === current.twinProblem.correctChoice) {
      this.isCorrect.set(true);
      this.wrongAttemptMessage.set(null);
      this.claimSessionStars(current.sessionId, choice);
    } else {
      this.wrongAttemptMessage.set(
        `Nice try! "${choice}" is not quite right yet. Peek at a Socratic hint below and try another choice!`
      );
      if (this.revealedHintCount() === 0 && current.socraticHints.length > 0) {
        this.revealedHintCount.set(1);
      }
    }
  }

  revealNextHint(): void {
    const current = this.session();
    if (!current) return;
    if (this.revealedHintCount() < current.socraticHints.length) {
      this.revealedHintCount.update((n) => n + 1);
    }
  }

  private claimSessionStars(sessionId: number, answer: string): void {
    this.savingCompletion.set(true);
    this.completionError.set(null);

    this.dashboardService
      .completeHomeworkSession(sessionId, answer, this.revealedHintCount())
      .subscribe({
        next: (res) => {
          this.savingCompletion.set(false);
          this.starsEarned.set(res.starsEarned);
          if (res.newlyUnlockedBadges?.length) {
            this.newlyUnlockedBadges.set(res.newlyUnlockedBadges);
          }
        },
        error: () => {
          this.savingCompletion.set(false);
          this.completionError.set('Awesome answer! (Could not sync stars to server right now.)');
        },
      });
  }

  speakText(text: string): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    this.stopSpeech();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.92;
    utterance.pitch = 1.05;
    window.speechSynthesis.speak(utterance);
  }

  readSceneAloud(scene: FlowStoryboardScene, index: number): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    this.stopSpeech();

    const utterance = new SpeechSynthesisUtterance(scene.narration);
    utterance.rate = 0.95;
    utterance.pitch = 1.05;
    utterance.onend = () => this.speakingSceneIndex.set(null);
    utterance.onerror = () => this.speakingSceneIndex.set(null);

    this.speakingSceneIndex.set(index);
    window.speechSynthesis.speak(utterance);
  }

  stopSpeech(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.speakingSceneIndex.set(null);
  }

  gradeLabel(level: number): string {
    return formatGradeLabel(level);
  }
}
