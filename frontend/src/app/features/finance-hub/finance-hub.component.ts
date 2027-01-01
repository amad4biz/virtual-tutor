import { CommonModule } from '@angular/common';
import { Component, OnDestroy, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  BadgeSummary,
  FinanceLesson,
  FinancePracticeDrill,
  FinanceScenario,
  FlowStoryboardScene,
  formatGradeLabel,
} from '../../core/models/tutor.models';
import { CelebrationService } from '../../core/services/celebration.service';
import { DashboardService } from '../../core/services/dashboard.service';
import { FinanceService } from '../../core/services/finance.service';
import { TeacherExplainerService } from '../../core/services/teacher-explainer.service';
import { VoiceService } from '../../core/services/voice.service';
import { ExplainerSlideVisualComponent } from '../../shared/explainer-slide-visual/explainer-slide-visual.component';
import { MoneyWorkspaceComponent } from '../../shared/money-workspace/money-workspace.component';
import { OwlMascotComponent } from '../../shared/owl-mascot/owl-mascot.component';
import { PrizeTrackerBannerComponent } from '../../shared/prize-tracker-banner/prize-tracker-banner.component';

interface SavingsGoalPreset {
  label: string;
  emoji: string;
  cost: number;
}

@Component({
  selector: 'app-finance-hub',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    OwlMascotComponent,
    ExplainerSlideVisualComponent,
    MoneyWorkspaceComponent,
    PrizeTrackerBannerComponent,
  ],
  templateUrl: './finance-hub.component.html',
  styleUrl: './finance-hub.component.css',
})
export class FinanceHubComponent implements OnDestroy {
  private readonly financeService = inject(FinanceService);
  private readonly dashboardService = inject(DashboardService);
  private readonly celebrationService = inject(CelebrationService);
  private readonly teacherExplainer = inject(TeacherExplainerService);
  readonly voiceService = inject(VoiceService);

  readonly activeStudent = this.dashboardService.activeStudent;

  // Top hub tab: 'lessons', 'drills', or 'jars_lab'
  readonly hubTab = signal<'lessons' | 'drills' | 'jars_lab'>('lessons');

  readonly lessons = signal<FinanceLesson[]>([]);
  readonly practiceDrills = signal<FinancePracticeDrill[]>([]);
  readonly startingDrillSlug = signal<string | null>(null);
  readonly totalCompletedRuns = signal<number>(0);
  readonly uniqueCompletedCount = signal<number>(0);
  readonly loadingLessons = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);

  private lastStudentKey = '';
  private lessonsLoadSeq = 0;

  // Active Lesson Runner (Step 1: Slides, Step 2: 3 Scenarios)
  readonly activeLesson = signal<FinanceLesson | null>(null);
  readonly lessonStage = signal<'learn' | 'practice'>('learn');
  readonly currentSlideIndex = signal<number>(0);
  readonly isPlayingLesson = signal<boolean>(false);
  readonly slowLessonVoice = signal<boolean>(false);

  readonly activeLessonIsDrill = computed<boolean>(
    () => (this.activeLesson()?.storyboard?.length || 0) === 0
  );

  readonly currentSlide = computed<FlowStoryboardScene | null>(() => {
    const lesson = this.activeLesson();
    if (!lesson) return null;
    return lesson.storyboard[this.currentSlideIndex()] || null;
  });

  // Scenario Quiz State
  readonly currentScenarioIndex = signal<number>(0);
  readonly selectedChoice = signal<string | null>(null);
  readonly isAnswered = signal<boolean>(false);
  readonly isCorrect = signal<boolean>(false);
  readonly showHint = signal<boolean>(false);
  readonly showMoneyHelper = signal<boolean>(false);
  readonly hadWrongAttemptOnCurrent = signal<boolean>(false);
  readonly scoreCorrect = signal<number>(0);
  readonly lessonFinished = signal<boolean>(false);
  readonly lessonPassed = signal<boolean>(false);
  readonly lessonScorePct = signal<number>(0);
  readonly savingCompletion = signal<boolean>(false);
  readonly loadingFreshScenarios = signal<boolean>(false);
  readonly starsEarned = signal<number | null>(null);
  readonly newlyUnlockedBadges = signal<BadgeSummary[]>([]);

  readonly currentScenario = computed<FinanceScenario | null>(() => {
    const lesson = this.activeLesson();
    if (!lesson) return null;
    return lesson.scenarios[this.currentScenarioIndex()] || null;
  });

  readonly hasNextScenario = computed(() => {
    const lesson = this.activeLesson();
    if (!lesson) return false;
    return this.currentScenarioIndex() < lesson.scenarios.length - 1;
  });

  // =========================================================================
  // INTERACTIVE LAB: My 3 Money Jars & Savings Goal Planner + Lemonade Stand
  // =========================================================================
  readonly allowanceOptions = [5, 10, 15, 20];
  readonly weeklyAllowance = signal<number>(10);
  readonly saveJar = signal<number>(5);
  readonly spendJar = signal<number>(4);
  readonly shareJar = signal<number>(1);

  readonly goalPresets: SavingsGoalPreset[] = [
    { label: 'Soccer Ball', emoji: '⚽', cost: 24 },
    { label: 'Bike Helmet', emoji: '🚲', cost: 30 },
    { label: 'Building Kit', emoji: '🧱', cost: 36 },
    { label: 'Headphones', emoji: '🎧', cost: 48 },
    { label: 'Art Easel', emoji: '🎨', cost: 20 },
  ];
  readonly selectedGoalLabel = signal<string>('Soccer Ball');
  readonly selectedGoalEmoji = signal<string>('⚽');
  readonly goalCost = signal<number>(24);

  readonly unallocatedDollars = computed(
    () => this.weeklyAllowance() - (this.saveJar() + this.spendJar() + this.shareJar())
  );

  readonly savePct = computed(() =>
    Math.round((this.saveJar() / Math.max(1, this.weeklyAllowance())) * 100)
  );
  readonly spendPct = computed(() =>
    Math.round((this.spendJar() / Math.max(1, this.weeklyAllowance())) * 100)
  );
  readonly sharePct = computed(() =>
    Math.round((this.shareJar() / Math.max(1, this.weeklyAllowance())) * 100)
  );

  readonly weeksToGoal = computed(() => {
    const perWeek = this.saveJar();
    if (perWeek <= 0) return null;
    return Math.ceil(Math.max(1, this.goalCost()) / perWeek);
  });

  // Lemonade Stand Profit Mini-Lab
  readonly cupsSold = signal<number>(15);
  readonly pricePerCup = signal<number>(2);
  readonly supplyCost = signal<number>(10);

  readonly lemonadeRevenue = computed(() => this.cupsSold() * this.pricePerCup());
  readonly lemonadeProfit = computed(() => this.lemonadeRevenue() - this.supplyCost());

  constructor() {
    effect(() => {
      const student = this.activeStudent();
      if (!student || student.id <= 0) return;
      const key = `${student.id}:${student.gradeLevel}`;
      if (key === this.lastStudentKey) return;
      const switching = this.lastStudentKey !== '';
      this.lastStudentKey = key;

      if (switching) {
        this.closeLesson();
      }
      this.loadLessons(student.id);
    });
  }

  ngOnDestroy(): void {
    this.stopLessonAudio();
  }

  loadLessons(studentId: number): void {
    const seq = ++this.lessonsLoadSeq;
    this.loadingLessons.set(true);
    this.errorMessage.set(null);

    this.financeService.getLessons(studentId).subscribe({
      next: (res) => {
        if (seq !== this.lessonsLoadSeq) return;
        this.loadingLessons.set(false);
        this.lessons.set(res.lessons || []);
        this.practiceDrills.set(res.practiceDrills || []);
        this.totalCompletedRuns.set(res.summary?.totalRuns || 0);
        this.uniqueCompletedCount.set(res.summary?.uniqueLessonsCompleted || 0);
      },
      error: (err) => {
        if (seq !== this.lessonsLoadSeq) return;
        this.loadingLessons.set(false);
        this.errorMessage.set(
          err?.error?.error || 'Could not load Money Smarts lessons right now. Please try again!'
        );
      },
    });
  }

  startLesson(lesson: FinanceLesson): void {
    this.stopLessonAudio();
    this.activeLesson.set(lesson);
    this.lessonStage.set(lesson.storyboard?.length ? 'learn' : 'practice');
    this.currentSlideIndex.set(0);
    this.currentScenarioIndex.set(0);
    this.selectedChoice.set(null);
    this.isAnswered.set(false);
    this.isCorrect.set(false);
    this.showHint.set(false);
    this.showMoneyHelper.set(false);
    this.hadWrongAttemptOnCurrent.set(false);
    this.scoreCorrect.set(0);
    this.lessonFinished.set(false);
    this.lessonPassed.set(false);
    this.lessonScorePct.set(0);
    this.starsEarned.set(null);
    this.newlyUnlockedBadges.set([]);
  }

  startPracticeDrill(drill: FinancePracticeDrill): void {
    const studentId = this.activeStudent().id;
    if (!studentId || this.startingDrillSlug()) return;

    this.startingDrillSlug.set(drill.slug);
    this.errorMessage.set(null);

    this.financeService.startPracticeDrill(studentId, drill.slug).subscribe({
      next: (res) => {
        this.startingDrillSlug.set(null);
        const drillAsLesson: FinanceLesson = {
          slug: drill.slug,
          gradeLevel: drill.gradeLevel,
          emoji: drill.emoji,
          skillTag: drill.skillTag,
          title: drill.title,
          summary: drill.summary,
          storyboard: [],
          scenarios: res.scenarios || [],
          isFreshSet: true,
          completedCount: drill.completedCount,
          bestScore: drill.bestScore,
          lastCompletedAt: drill.lastCompletedAt,
        };
        this.startLesson(drillAsLesson);
      },
      error: (err) => {
        this.startingDrillSlug.set(null);
        this.errorMessage.set(
          err?.error?.error || 'Could not start that practice drill right now. Please try again!'
        );
      },
    });
  }

  closeLesson(): void {
    this.stopLessonAudio();
    this.showMoneyHelper.set(false);
    this.activeLesson.set(null);
  }

  toggleMoneyHelper(): void {
    this.showMoneyHelper.update((v) => !v);
  }

  setLessonStage(stage: 'learn' | 'practice'): void {
    if (stage !== 'learn') {
      this.stopLessonAudio();
    }
    this.lessonStage.set(stage);
  }

  // --- Audio Chalkboard Controls ---
  playLessonFrom(startIndex = this.currentSlideIndex()): void {
    const slides = this.activeLesson()?.storyboard || [];
    if (slides.length === 0) return;

    const safeIdx = Math.max(0, Math.min(slides.length - 1, startIndex));
    this.currentSlideIndex.set(safeIdx);
    this.isPlayingLesson.set(true);
    this.playSlideAt(safeIdx);
  }

  private playSlideAt(index: number): void {
    const slides = this.activeLesson()?.storyboard || [];
    const slide = slides[index];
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
        if (nextIdx < slides.length) {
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
    const slides = this.activeLesson()?.storyboard || [];
    if (index < 0 || index >= slides.length) return;
    const wasPlaying = this.isPlayingLesson();
    this.stopLessonAudio();
    this.currentSlideIndex.set(index);
    if (wasPlaying) {
      this.playLessonFrom(index);
    }
  }

  toggleSlowLessonVoice(): void {
    const next = !this.slowLessonVoice();
    this.slowLessonVoice.set(next);
    if (this.voiceService.isSpeaking()) {
      this.voiceService.setPlaybackRate(next ? 0.84 : 0.95);
    }
  }

  // --- Money Scenario Handlers ---
  chooseScenarioAnswer(choice: string): void {
    const scenario = this.currentScenario();
    const lesson = this.activeLesson();
    if (!scenario || !lesson || this.isCorrect()) return;

    this.selectedChoice.set(choice);
    this.isAnswered.set(true);

    if (choice === scenario.correctChoice) {
      this.isCorrect.set(true);
      if (!this.hadWrongAttemptOnCurrent()) {
        this.scoreCorrect.update((n) => n + 1);
      }

      if (!this.hasNextScenario()) {
        this.finishLesson(lesson);
      } else {
        this.celebrationService.celebrateQuickWin(
          `Smart choice, ${this.activeStudent().name}! You nailed that money scenario!`
        );
      }
    } else {
      this.hadWrongAttemptOnCurrent.set(true);
      this.showHint.set(true);
    }
  }

  nextScenario(): void {
    if (!this.hasNextScenario()) return;
    this.currentScenarioIndex.update((i) => i + 1);
    this.selectedChoice.set(null);
    this.isAnswered.set(false);
    this.isCorrect.set(false);
    this.hadWrongAttemptOnCurrent.set(false);
    this.showHint.set(false);
    this.voiceService.stop();
  }

  loadFreshScenarios(): void {
    const lesson = this.activeLesson();
    if (!lesson || this.loadingFreshScenarios()) return;

    this.loadingFreshScenarios.set(true);
    this.voiceService.stop();

    this.financeService.getFreshScenarios(this.activeStudent().id, lesson.slug).subscribe({
      next: (res) => {
        this.loadingFreshScenarios.set(false);
        this.activeLesson.set({
          ...lesson,
          scenarios: res.scenarios,
          isFreshSet: true,
        });
        this.lessonStage.set('practice');
        this.currentScenarioIndex.set(0);
        this.selectedChoice.set(null);
        this.isAnswered.set(false);
        this.isCorrect.set(false);
        this.hadWrongAttemptOnCurrent.set(false);
        this.showHint.set(false);
        this.scoreCorrect.set(0);
        this.lessonFinished.set(false);
        this.lessonPassed.set(false);
        this.lessonScorePct.set(0);
        this.starsEarned.set(null);
        this.newlyUnlockedBadges.set([]);
      },
      error: () => {
        this.loadingFreshScenarios.set(false);
      },
    });
  }

  private finishLesson(lesson: FinanceLesson): void {
    const total = lesson.scenarios.length;
    const correct = this.scoreCorrect();
    const scorePct = total > 0 ? Math.round((correct / total) * 100) : 0;
    const passed = total > 0 && correct * 100 >= total * 75;

    this.lessonFinished.set(true);
    this.lessonPassed.set(passed);
    this.lessonScorePct.set(scorePct);
    this.savingCompletion.set(true);

    const learnerName = this.activeStudent().name;
    if (passed) {
      this.celebrationService.celebrateBigWin({
        title: `Money Smarts Star, ${learnerName}!`,
        subtitle: `You scored ${correct}/${total} (${scorePct}%) on "${lesson.title}"!`,
        spokenPhrase: `Hoo-hoo! Way to go, ${learnerName}! You passed your Money Smarts lesson with ${scorePct} percent!`,
        emoji: '💰',
      });
    }

    this.financeService
      .completeLesson({
        studentId: this.activeStudent().id,
        lessonSlug: lesson.slug,
        scoreCorrect: correct,
        totalQuestions: total,
      })
      .subscribe({
        next: (res) => {
          this.savingCompletion.set(false);
          if (res.passed !== undefined) {
            this.lessonPassed.set(Boolean(res.passed));
          }
          if (res.scorePct !== undefined) {
            this.lessonScorePct.set(res.scorePct);
          }
          this.starsEarned.set(res.starsEarned);
          this.newlyUnlockedBadges.set(res.newlyUnlockedBadges || []);
          this.loadLessons(this.activeStudent().id);
        },
        error: () => {
          this.savingCompletion.set(false);
        },
      });
  }

  openTeacherLesson(): void {
    const lesson = this.activeLesson();
    const scenario = this.currentScenario();
    if (!lesson) return;
    this.stopLessonAudio();
    this.teacherExplainer.openLesson({
      studentId: this.activeStudent().id,
      mode: 'finance_lesson',
      topicTitle: lesson.title,
      contextText: `${lesson.summary} | Scenario: ${scenario?.question || ''}`,
      gradeLevel: lesson.gradeLevel,
    });
  }

  speakText(text: string): void {
    this.isPlayingLesson.set(false);
    this.voiceService.speak(text, undefined, { style: 'teacher' });
  }

  // --- Money Jars Lab Actions ---
  setAllowance(amount: number): void {
    this.weeklyAllowance.set(amount);
    const save = Math.round(amount * 0.5);
    const share = Math.max(1, Math.round(amount * 0.1));
    const spend = Math.max(0, amount - save - share);
    this.saveJar.set(save);
    this.spendJar.set(spend);
    this.shareJar.set(share);
  }

  adjustJar(jar: 'save' | 'spend' | 'share', delta: number): void {
    const total = this.weeklyAllowance();
    const curSave = this.saveJar();
    const curSpend = this.spendJar();
    const curShare = this.shareJar();

    if (delta > 0) {
      if (curSave + curSpend + curShare >= total) {
        // Borrow $1 automatically from another jar so total always equals allowance!
        if (jar === 'save') {
          if (curSpend > 0) this.spendJar.set(curSpend - 1);
          else if (curShare > 0) this.shareJar.set(curShare - 1);
          else return;
          this.saveJar.set(curSave + 1);
        } else if (jar === 'spend') {
          if (curSave > 0) this.saveJar.set(curSave - 1);
          else if (curShare > 0) this.shareJar.set(curShare - 1);
          else return;
          this.spendJar.set(curSpend + 1);
        } else {
          if (curSpend > 0) this.spendJar.set(curSpend - 1);
          else if (curSave > 0) this.saveJar.set(curSave - 1);
          else return;
          this.shareJar.set(curShare + 1);
        }
      } else {
        if (jar === 'save') this.saveJar.set(curSave + 1);
        else if (jar === 'spend') this.spendJar.set(curSpend + 1);
        else this.shareJar.set(curShare + 1);
      }
    } else if (delta < 0) {
      if (jar === 'save' && curSave > 0) this.saveJar.set(curSave - 1);
      else if (jar === 'spend' && curSpend > 0) this.spendJar.set(curSpend - 1);
      else if (jar === 'share' && curShare > 0) this.shareJar.set(curShare - 1);
    }
  }

  pickGoalPreset(preset: SavingsGoalPreset): void {
    this.selectedGoalLabel.set(preset.label);
    this.selectedGoalEmoji.set(preset.emoji);
    this.goalCost.set(preset.cost);
  }

  gradeLabel(level: number): string {
    return formatGradeLabel(level);
  }
}
