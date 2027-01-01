import { CommonModule } from '@angular/common';
import { Component, OnDestroy, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  BadgeSummary,
  MathFluencyQuestion,
  SpellingBeeMode,
  SpellingBeeQuestion,
  SpellingStatsResponse,
  formatGradeLabel,
} from '../../core/models/tutor.models';
import { CelebrationService } from '../../core/services/celebration.service';
import { DashboardService } from '../../core/services/dashboard.service';
import { QuestsService } from '../../core/services/quests.service';
import { TeacherExplainerService } from '../../core/services/teacher-explainer.service';
import { VoiceService } from '../../core/services/voice.service';
import { PrizeTrackerBannerComponent } from '../../shared/prize-tracker-banner/prize-tracker-banner.component';

interface SpellingOutcomeDetail {
  word: string;
  attempt: string;
  correct: boolean;
  sentence: string;
  hint: string;
  source: string;
}

@Component({
  selector: 'app-daily-quests',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, PrizeTrackerBannerComponent],
  templateUrl: './daily-quests.component.html',
  styleUrl: './daily-quests.component.css',
})
export class DailyQuestsComponent implements OnDestroy {
  private readonly questsService = inject(QuestsService);
  private readonly dashboardService = inject(DashboardService);
  private readonly voiceService = inject(VoiceService);
  private readonly celebrationService = inject(CelebrationService);
  private readonly teacherExplainer = inject(TeacherExplainerService);

  readonly activeStudent = this.dashboardService.activeStudent;

  readonly loadingQuest = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);

  readonly activeQuestType = signal<'math_fluency' | 'spelling_bee' | null>(null);
  readonly activeSpellingMode = signal<SpellingBeeMode>('adaptive');
  readonly mathQuestions = signal<MathFluencyQuestion[]>([]);
  readonly spellingQuestions = signal<SpellingBeeQuestion[]>([]);
  readonly currentIndex = signal<number>(0);

  // Per-word mastery stats for active student
  readonly spellingStats = signal<SpellingStatsResponse | null>(null);
  readonly spellingOutcomes = signal<SpellingOutcomeDetail[]>([]);
  readonly newlyMasteredWords = signal<number>(0);

  // Per-question feedback state
  readonly answeredCurrent = signal<boolean>(false);
  readonly currentWasCorrect = signal<boolean>(false);
  readonly selectedMathChoice = signal<string | null>(null);
  readonly spellingInput = signal<string>('');
  readonly usedTileIndices = signal<number[]>([]);
  readonly showQuestHint = signal<boolean>(false);

  // Quest score & completion state
  readonly scoreCorrect = signal<number>(0);
  readonly questFinished = signal<boolean>(false);
  readonly savingResult = signal<boolean>(false);
  readonly starsEarned = signal<number | null>(null);
  readonly newBadges = signal<BadgeSummary[]>([]);

  readonly totalQuestions = computed(() =>
    this.activeQuestType() === 'math_fluency'
      ? this.mathQuestions().length
      : this.spellingQuestions().length
  );

  readonly questScorePct = computed(() => {
    const total = this.totalQuestions();
    return total > 0 ? Math.round((this.scoreCorrect() / total) * 100) : 0;
  });

  readonly questPassed = computed(() => {
    const total = this.totalQuestions();
    return total > 0 && this.scoreCorrect() * 100 >= total * 75;
  });

  readonly currentMath = computed(() => this.mathQuestions()[this.currentIndex()] || null);
  readonly currentSpelling = computed(() => this.spellingQuestions()[this.currentIndex()] || null);

  private lastStudentKey = '';
  private statsLoadSeq = 0;

  constructor() {
    effect(() => {
      const student = this.activeStudent();
      if (!student || student.id <= 0) return;
      const key = `${student.id}:${student.gradeLevel}`;
      if (key === this.lastStudentKey) return;
      const switching = this.lastStudentKey !== '';
      this.lastStudentKey = key;

      if (switching) {
        this.voiceService.stop();
        this.resetQuestState();
        this.activeQuestType.set(null);
        this.errorMessage.set(null);
      }
      this.refreshSpellingStats(student.id);
    });
  }

  ngOnDestroy(): void {
    this.voiceService.stop();
  }

  refreshSpellingStats(studentId: number): void {
    const seq = ++this.statsLoadSeq;
    this.questsService.getSpellingStats(studentId).subscribe({
      next: (stats) => {
        if (seq !== this.statsLoadSeq) return;
        this.spellingStats.set(stats);
      },
      error: () => {},
    });
  }

  startQuest(
    type: 'math_fluency' | 'spelling_bee',
    spellingMode: SpellingBeeMode = 'adaptive'
  ): void {
    const student = this.activeStudent();
    if (!student?.id) return;

    this.errorMessage.set(null);
    this.loadingQuest.set(true);
    this.activeSpellingMode.set(spellingMode);
    this.resetQuestState();

    this.questsService.generateQuest(student.id, type, spellingMode).subscribe({
      next: (res) => {
        this.loadingQuest.set(false);
        this.activeQuestType.set(res.questType);
        if (res.questType === 'math_fluency') {
          this.mathQuestions.set(res.questions as MathFluencyQuestion[]);
        } else {
          const list = res.questions as SpellingBeeQuestion[];
          this.spellingQuestions.set(list);
          if (list[0]) {
            setTimeout(() => this.speakText(list[0].word), 250);
          }
        }
      },
      error: (err) => {
        this.loadingQuest.set(false);
        this.errorMessage.set(err?.error?.error || 'Could not start your quest right now.');
      },
    });
  }

  // --- Math Fluency Answer ---
  pickMathChoice(choice: string): void {
    const q = this.currentMath();
    if (!q || this.answeredCurrent()) return;

    const correct = choice === q.correctAnswer;
    this.selectedMathChoice.set(choice);
    this.answeredCurrent.set(true);
    this.currentWasCorrect.set(correct);
    if (correct) {
      this.scoreCorrect.update((s) => s + 1);
      this.celebrationService.celebrateQuickWin('Awesome math thinking!');
    }
  }

  // --- Spelling Bee Tile & Keyboard Handlers ---
  tapLetterTile(letter: string, index: number): void {
    if (this.answeredCurrent() || this.usedTileIndices().includes(index)) return;
    this.usedTileIndices.update((arr) => [...arr, index]);
    this.spellingInput.update((val) => val + letter);
  }

  backspaceSpelling(): void {
    if (this.answeredCurrent()) return;
    this.usedTileIndices.update((arr) => arr.slice(0, -1));
    this.spellingInput.update((val) => val.slice(0, -1));
  }

  clearSpelling(): void {
    if (this.answeredCurrent()) return;
    this.usedTileIndices.set([]);
    this.spellingInput.set('');
  }

  onManualSpellingInput(value: string): void {
    this.spellingInput.set(value);
    this.usedTileIndices.set([]);
  }

  checkSpelling(): void {
    const q = this.currentSpelling();
    if (!q || this.answeredCurrent()) return;

    const cleanAttempt = this.spellingInput().trim().toLowerCase();
    if (!cleanAttempt) return;

    const correct = cleanAttempt === q.word.toLowerCase();
    this.answeredCurrent.set(true);
    this.currentWasCorrect.set(correct);

    this.spellingOutcomes.update((list) => [
      ...list,
      {
        word: q.word,
        attempt: cleanAttempt,
        correct,
        sentence: q.sentence,
        hint: q.hint,
        source: q.source || (q.fromPhonicsGap ? 'phonics_gap' : 'curated'),
      },
    ]);

    if (correct) {
      this.scoreCorrect.update((s) => s + 1);
      this.celebrationService.celebrateQuickWin(`Mastered "${q.word}"!`);
    }
  }

  nextQuestion(): void {
    const nextIdx = this.currentIndex() + 1;
    if (nextIdx >= this.totalQuestions()) {
      this.finishQuest();
      return;
    }

    this.currentIndex.set(nextIdx);
    this.answeredCurrent.set(false);
    this.currentWasCorrect.set(false);
    this.selectedMathChoice.set(null);
    this.spellingInput.set('');
    this.usedTileIndices.set([]);
    this.showQuestHint.set(false);

    if (this.activeQuestType() === 'spelling_bee') {
      const nextWord = this.spellingQuestions()[nextIdx];
      if (nextWord) {
        setTimeout(() => this.speakText(nextWord.word), 200);
      }
    }
  }

  private finishQuest(): void {
    const type = this.activeQuestType();
    if (!type) return;

    this.questFinished.set(true);
    this.savingResult.set(true);

    const learnerName = this.activeStudent().name;
    const passed = this.questPassed();
    if (passed) {
      this.celebrationService.celebrateBigWin({
        title: `Quest Complete, ${learnerName}!`,
        subtitle: `You scored ${this.scoreCorrect()} out of ${this.totalQuestions()} (${this.questScorePct()}%)!`,
        spokenPhrase: `Hoo-hoo! Great job, ${learnerName}! You passed your quest!`,
        emoji: '🏆',
      });
    }

    this.questsService
      .completeQuest({
        studentId: this.activeStudent().id,
        questType: type,
        scoreCorrect: this.scoreCorrect(),
        totalQuestions: this.totalQuestions(),
        details: type === 'spelling_bee' ? this.spellingOutcomes() : [],
      })
      .subscribe({
        next: (res) => {
          this.savingResult.set(false);
          this.starsEarned.set(res.starsEarned);
          this.newBadges.set(res.newlyUnlockedBadges || []);
          this.newlyMasteredWords.set(res.newlyMasteredWords || 0);
          if (res.spellingStats) {
            this.spellingStats.set(res.spellingStats);
          }
        },
        error: () => {
          this.savingResult.set(false);
        },
      });
  }

  exitToMenu(): void {
    this.resetQuestState();
    this.activeQuestType.set(null);
    if (this.activeStudent()?.id > 0) {
      this.refreshSpellingStats(this.activeStudent().id);
    }
  }

  openMathStrategyLesson(): void {
    const q = this.currentMath();
    if (!q) return;
    this.teacherExplainer.openLesson({
      studentId: this.activeStudent().id,
      mode: 'quest_math',
      topicTitle: 'Math Fluency Strategy',
      contextText: `${q.prompt} | Hint: ${q.visualHint}`,
      gradeLevel: this.activeStudent().gradeLevel,
    });
  }

  openSpellingPatternLesson(): void {
    const q = this.currentSpelling();
    if (!q) return;
    this.teacherExplainer.openLesson({
      studentId: this.activeStudent().id,
      mode: 'quest_spelling',
      topicTitle: 'Spelling & Phonics Trick',
      contextText: `Phonics clue: ${q.hint} (Do NOT say or spell the target word "${q.word}"!)`,
      gradeLevel: this.activeStudent().gradeLevel,
    });
  }

  speakText(text: string): void {
    this.voiceService.speak(text);
  }

  gradeLabel(level: number): string {
    return formatGradeLabel(level);
  }

  private resetQuestState(): void {
    this.mathQuestions.set([]);
    this.spellingQuestions.set([]);
    this.spellingOutcomes.set([]);
    this.newlyMasteredWords.set(0);
    this.currentIndex.set(0);
    this.answeredCurrent.set(false);
    this.currentWasCorrect.set(false);
    this.selectedMathChoice.set(null);
    this.spellingInput.set('');
    this.usedTileIndices.set([]);
    this.showQuestHint.set(false);
    this.scoreCorrect.set(0);
    this.questFinished.set(false);
    this.savingResult.set(false);
    this.starsEarned.set(null);
    this.newBadges.set([]);
  }
}
