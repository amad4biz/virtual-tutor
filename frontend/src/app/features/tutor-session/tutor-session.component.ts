import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  BadgeSummary,
  FlowStoryboardScene,
  TwinProblem,
  formatGradeLabel,
} from '../../core/models/tutor.models';
import { CelebrationService } from '../../core/services/celebration.service';
import { DashboardService } from '../../core/services/dashboard.service';
import { HomeworkUploadService } from '../../core/services/homework-upload.service';
import { TeacherExplainerService } from '../../core/services/teacher-explainer.service';
import { VoiceService } from '../../core/services/voice.service';
import { ExplainerSlideVisualComponent } from '../../shared/explainer-slide-visual/explainer-slide-visual.component';
import { MathWorkspaceComponent } from '../../shared/math-workspace/math-workspace.component';
import { OwlMascotComponent } from '../../shared/owl-mascot/owl-mascot.component';

@Component({
  selector: 'app-tutor-session',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    MathWorkspaceComponent,
    OwlMascotComponent,
    ExplainerSlideVisualComponent,
  ],
  templateUrl: './tutor-session.component.html',
  styleUrl: './tutor-session.component.css',
})
export class TutorSessionComponent implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly homeworkService = inject(HomeworkUploadService);
  private readonly dashboardService = inject(DashboardService);
  readonly voiceService = inject(VoiceService);
  private readonly celebrationService = inject(CelebrationService);
  private readonly teacherExplainer = inject(TeacherExplainerService);

  readonly session = this.homeworkService.activeSession;
  readonly activeStudent = this.dashboardService.activeStudent;

  // Calm 2-step view switcher: 'learn' (Illustrated Audio Chalkboard) or 'practice' (3-Problem Set)
  readonly activeStage = signal<'learn' | 'practice'>('practice');

  // Animated Illustrated Audio Chalkboard state (1 slide at a time, auto-advances with ElevenLabs voice)
  readonly slides = signal<FlowStoryboardScene[]>([]);
  readonly currentSlideIndex = signal<number>(0);
  readonly isPlayingLesson = signal<boolean>(false);
  readonly slowLessonVoice = signal<boolean>(false);

  readonly currentSlide = computed<FlowStoryboardScene | null>(
    () => this.slides()[this.currentSlideIndex()] || null
  );

  // Multi-problem Practice Set state (3 progressive problems including a Real-World Word Problem)
  readonly practiceProblems = computed<TwinProblem[]>(() => {
    const current = this.session();
    if (!current) return [];
    if (Array.isArray(current.practiceProblems) && current.practiceProblems.length > 0) {
      return current.practiceProblems;
    }
    return current.twinProblem ? [current.twinProblem] : [];
  });

  readonly currentProblemIndex = signal<number>(0);
  readonly solvedCount = signal<number>(0);
  readonly totalHintsUsed = signal<number>(0);
  readonly sessionCompleted = signal<boolean>(false);

  readonly currentProblem = computed<TwinProblem | null>(() => {
    const list = this.practiceProblems();
    return list[this.currentProblemIndex()] || list[0] || null;
  });

  readonly hasNextProblem = computed(
    () => this.currentProblemIndex() < this.practiceProblems().length - 1
  );

  // Per-problem interaction state
  readonly selectedChoice = signal<string | null>(null);
  readonly isCorrect = signal<boolean>(false);
  readonly wrongAttemptMessage = signal<string | null>(null);
  readonly revealedHintCount = signal<number>(0);
  readonly showVisualHint = signal<boolean>(false);
  readonly showHelperTool = signal<boolean>(false);

  // Star reward state
  readonly savingCompletion = signal<boolean>(false);
  readonly loadingFreshProblems = signal<boolean>(false);
  readonly starsEarned = signal<number | null>(null);
  readonly newlyUnlockedBadges = signal<BadgeSummary[]>([]);
  readonly completionError = signal<string | null>(null);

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

  readonly conceptHintKey = computed(() => {
    const current = this.session();
    return current ? `${current.conceptTag} ${current.conceptTitle}` : '';
  });

  constructor() {
    effect(() => {
      const student = this.activeStudent();
      const current = this.session();
      if (student?.id > 0 && current && current.studentId !== student.id) {
        this.stopLessonAudio();
        this.homeworkService.setActiveSession(null);
        this.router.navigate(['/math']);
      }
    });
  }

  ngOnInit(): void {
    const current = this.session();
    const student = this.activeStudent();
    if (!current) return;
    if (student?.id > 0 && current.studentId !== student.id) {
      this.homeworkService.setActiveSession(null);
      this.router.navigate(['/math']);
      return;
    }
    this.slides.set(current.storyboard || []);
    this.activeStage.set((current.storyboard || []).length > 0 ? 'learn' : 'practice');
  }

  ngOnDestroy(): void {
    this.stopLessonAudio();
  }

  setStage(stage: 'learn' | 'practice'): void {
    if (stage !== 'learn') {
      this.stopLessonAudio();
    }
    this.activeStage.set(stage);
  }

  // --- Animated Audio Chalkboard Controls ---
  playFullLessonFrom(startIndex = this.currentSlideIndex()): void {
    const list = this.slides();
    if (list.length === 0) return;

    const safeIndex = Math.max(0, Math.min(list.length - 1, startIndex));
    this.currentSlideIndex.set(safeIndex);
    this.isPlayingLesson.set(true);
    this.playSlideAt(safeIndex);
  }

  private playSlideAt(index: number): void {
    const list = this.slides();
    const slide = list[index];
    if (!slide || !this.isPlayingLesson()) {
      this.isPlayingLesson.set(false);
      return;
    }

    this.currentSlideIndex.set(index);
    const rate = this.slowLessonVoice() ? 0.84 : 0.95;

    this.voiceService.speak(
      slide.narration,
      () => {
        if (!this.isPlayingLesson()) return;
        const nextIdx = index + 1;
        if (nextIdx < list.length) {
          setTimeout(() => {
            if (this.isPlayingLesson()) {
              this.playSlideAt(nextIdx);
            }
          }, 450);
        } else {
          this.isPlayingLesson.set(false);
        }
      },
      { style: 'teacher', playbackRate: rate }
    );
  }

  stopLessonAudio(): void {
    this.isPlayingLesson.set(false);
    this.voiceService.stop();
  }

  goToSlide(index: number): void {
    const list = this.slides();
    if (index < 0 || index >= list.length) return;
    const wasPlaying = this.isPlayingLesson();
    this.stopLessonAudio();
    this.currentSlideIndex.set(index);
    if (wasPlaying) {
      this.playFullLessonFrom(index);
    }
  }

  toggleSlowLessonVoice(): void {
    const next = !this.slowLessonVoice();
    this.slowLessonVoice.set(next);
    if (this.voiceService.isSpeaking()) {
      this.voiceService.setPlaybackRate(next ? 0.84 : 0.95);
    }
  }

  // --- Practice Problem Set Handlers ---
  chooseAnswer(choice: string): void {
    const current = this.session();
    const problem = this.currentProblem();
    if (!current || !problem || this.isCorrect()) return;

    this.selectedChoice.set(choice);

    if (choice === problem.correctChoice) {
      this.isCorrect.set(true);
      this.wrongAttemptMessage.set(null);
      const nextSolved = Math.max(this.solvedCount(), this.currentProblemIndex() + 1);
      this.solvedCount.set(nextSolved);

      const learnerName = this.activeStudent().name;
      const isFinalProblem = !this.hasNextProblem();

      if (isFinalProblem) {
        this.sessionCompleted.set(true);
        this.celebrationService.celebrateBigWin({
          title: `Math Star, ${learnerName}!`,
          subtitle: `You solved all ${this.practiceProblems().length} practice problems!`,
          spokenPhrase: `Hoo-hoo! Amazing work, ${learnerName}! You solved every practice problem in this set!`,
          emoji: '🏆',
        });
        this.claimSessionStars(current.sessionId, choice, nextSolved);
      } else {
        this.celebrationService.celebrateQuickWin(
          `Problem ${this.currentProblemIndex() + 1} solved, ${learnerName}! Ready for the next one?`
        );
      }
    } else {
      this.wrongAttemptMessage.set(
        `Nice try! "${choice}" is not quite right yet. Tap "Need a Hint?" or "Open Helper Tool" below and try another choice!`
      );
      if (this.revealedHintCount() === 0 && current.socraticHints.length > 0) {
        this.revealedHintCount.set(1);
        this.totalHintsUsed.update((n) => n + 1);
      }
    }
  }

  nextProblem(): void {
    if (!this.hasNextProblem()) return;
    this.currentProblemIndex.update((i) => i + 1);
    this.selectedChoice.set(null);
    this.isCorrect.set(false);
    this.wrongAttemptMessage.set(null);
    this.revealedHintCount.set(0);
    this.showVisualHint.set(false);
    this.voiceService.stop();
  }

  loadFreshProblemSet(): void {
    const current = this.session();
    if (!current || this.loadingFreshProblems()) return;

    this.loadingFreshProblems.set(true);
    this.completionError.set(null);
    this.voiceService.stop();

    this.homeworkService
      .loadFreshProblems(this.activeStudent().id, current.conceptTag, current.gradeLevel)
      .subscribe({
        next: (res) => {
          this.loadingFreshProblems.set(false);
          this.homeworkService.setActiveSession({
            ...current,
            sessionId: res.sessionId ?? current.sessionId,
            twinProblem: res.twinProblem,
            practiceProblems: res.practiceProblems,
            socraticHints: res.socraticHints || current.socraticHints,
            isFreshSet: true,
          });
          this.currentProblemIndex.set(0);
          this.solvedCount.set(0);
          this.totalHintsUsed.set(0);
          this.sessionCompleted.set(false);
          this.selectedChoice.set(null);
          this.isCorrect.set(false);
          this.wrongAttemptMessage.set(null);
          this.revealedHintCount.set(0);
          this.showVisualHint.set(false);
          this.starsEarned.set(null);
          this.newlyUnlockedBadges.set([]);
          this.activeStage.set('practice');
        },
        error: () => {
          this.loadingFreshProblems.set(false);
          this.completionError.set('Could not load fresh problems right now. Please try again!');
        },
      });
  }

  revealNextHint(): void {
    const current = this.session();
    if (!current) return;
    if (this.revealedHintCount() < current.socraticHints.length) {
      this.revealedHintCount.update((n) => n + 1);
      this.totalHintsUsed.update((n) => n + 1);
    }
  }

  toggleVisualHint(): void {
    this.showVisualHint.update((v) => !v);
  }

  toggleHelperTool(): void {
    this.showHelperTool.update((v) => !v);
  }

  openTeacherLesson(): void {
    const current = this.session();
    const problem = this.currentProblem();
    if (!current) return;
    this.stopLessonAudio();
    this.teacherExplainer.openLesson({
      studentId: this.activeStudent().id,
      mode: 'math_concept',
      topicTitle: current.conceptTitle,
      contextText: `${current.conceptSummary} | Sample task: ${problem?.question || current.twinProblem.question}`,
      gradeLevel: current.gradeLevel,
    });
  }

  speakText(text: string): void {
    this.isPlayingLesson.set(false);
    this.voiceService.speak(text, undefined, { style: 'teacher' });
  }

  private claimSessionStars(sessionId: number, answer: string, problemsSolved: number): void {
    this.savingCompletion.set(true);
    this.completionError.set(null);

    this.dashboardService
      .completeHomeworkSession(sessionId, answer, this.totalHintsUsed(), problemsSolved)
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

  gradeLabel(level: number): string {
    return formatGradeLabel(level);
  }
}
