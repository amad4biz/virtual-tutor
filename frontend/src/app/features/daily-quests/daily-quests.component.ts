import { CommonModule } from '@angular/common';
import { Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  BadgeSummary,
  MathFluencyQuestion,
  SpellingBeeQuestion,
  formatGradeLabel,
} from '../../core/models/tutor.models';
import { DashboardService } from '../../core/services/dashboard.service';
import { QuestsService } from '../../core/services/quests.service';

@Component({
  selector: 'app-daily-quests',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './daily-quests.component.html',
  styleUrl: './daily-quests.component.css',
})
export class DailyQuestsComponent implements OnDestroy {
  private readonly questsService = inject(QuestsService);
  private readonly dashboardService = inject(DashboardService);

  readonly activeStudent = this.dashboardService.activeStudent;

  readonly loadingQuest = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);

  readonly activeQuestType = signal<'math_fluency' | 'spelling_bee' | null>(null);
  readonly mathQuestions = signal<MathFluencyQuestion[]>([]);
  readonly spellingQuestions = signal<SpellingBeeQuestion[]>([]);
  readonly currentIndex = signal<number>(0);

  // Per-question feedback state
  readonly answeredCurrent = signal<boolean>(false);
  readonly currentWasCorrect = signal<boolean>(false);
  readonly selectedMathChoice = signal<string | null>(null);
  readonly spellingInput = signal<string>('');
  readonly usedTileIndices = signal<number[]>([]);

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

  readonly currentMath = computed(() => this.mathQuestions()[this.currentIndex()] || null);
  readonly currentSpelling = computed(() => this.spellingQuestions()[this.currentIndex()] || null);

  ngOnDestroy(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  startQuest(type: 'math_fluency' | 'spelling_bee'): void {
    const student = this.activeStudent();
    if (!student?.id) return;

    this.errorMessage.set(null);
    this.loadingQuest.set(true);
    this.resetQuestState();

    this.questsService.generateQuest(student.id, type).subscribe({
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
    if (correct) {
      this.scoreCorrect.update((s) => s + 1);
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

    this.questsService
      .completeQuest({
        studentId: this.activeStudent().id,
        questType: type,
        scoreCorrect: this.scoreCorrect(),
        totalQuestions: this.totalQuestions(),
      })
      .subscribe({
        next: (res) => {
          this.savingResult.set(false);
          this.starsEarned.set(res.starsEarned);
          this.newBadges.set(res.newlyUnlockedBadges || []);
        },
        error: () => {
          this.savingResult.set(false);
        },
      });
  }

  exitToMenu(): void {
    this.resetQuestState();
    this.activeQuestType.set(null);
  }

  speakText(text: string): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.86;
    utterance.pitch = 1.04;
    window.speechSynthesis.speak(utterance);
  }

  gradeLabel(level: number): string {
    return formatGradeLabel(level);
  }

  private resetQuestState(): void {
    this.mathQuestions.set([]);
    this.spellingQuestions.set([]);
    this.currentIndex.set(0);
    this.answeredCurrent.set(false);
    this.currentWasCorrect.set(false);
    this.selectedMathChoice.set(null);
    this.spellingInput.set('');
    this.usedTileIndices.set([]);
    this.scoreCorrect.set(0);
    this.questFinished.set(false);
    this.savingResult.set(false);
    this.starsEarned.set(null);
    this.newBadges.set([]);
  }
}
