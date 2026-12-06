import { CommonModule } from '@angular/common';
import { Component, OnInit, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ChallengeGoalType,
  ChallengePrizeOption,
  FamilyChallenge,
  ParentDashboardAnalytics,
  PhonicsGapItem,
  SpellingStatsResponse,
  formatGradeLabel,
} from '../../core/models/tutor.models';
import { AuthService } from '../../core/services/auth.service';
import { ChallengesService } from '../../core/services/challenges.service';
import { DashboardService } from '../../core/services/dashboard.service';
import { QuestsService } from '../../core/services/quests.service';

@Component({
  selector: 'app-parent-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './parent-dashboard.component.html',
  styleUrl: './parent-dashboard.component.css',
})
export class ParentDashboardComponent implements OnInit {
  readonly authService = inject(AuthService);
  readonly dashboardService = inject(DashboardService);
  readonly challengesService = inject(ChallengesService);
  private readonly questsService = inject(QuestsService);

  readonly parent = this.authService.parent;
  readonly isUnlocked = this.authService.parentPinUnlocked;
  readonly students = this.dashboardService.students;
  readonly activeStudent = this.dashboardService.activeStudent;
  readonly challenges = this.challengesService.challenges;

  // 4-Digit PIN Gate state
  readonly pinDigits = signal<string>('');
  readonly isVerifyingPin = signal<boolean>(false);
  readonly pinError = signal<string | null>(null);
  readonly keypadNumbers = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  // Change PIN form state
  readonly showChangePinForm = signal<boolean>(false);
  readonly currentPinInput = signal<string>('');
  readonly newPinInput = signal<string>('');
  readonly isUpdatingPin = signal<boolean>(false);
  readonly pinUpdateMessage = signal<string | null>(null);

  // Analytics state
  readonly analytics = signal<ParentDashboardAnalytics | null>(null);
  readonly isLoadingAnalytics = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);

  // Adaptive Spelling Mastery & Weekly School Word List state
  readonly spellingStats = signal<SpellingStatsResponse | null>(null);
  readonly customWordsInput = signal<string>('');
  readonly isSavingCustomWords = signal<boolean>(false);
  readonly spellingNotice = signal<string | null>(null);

  // Add Child form state
  readonly showAddChildForm = signal<boolean>(false);
  readonly newChildName = signal<string>('');
  readonly newChildGrade = signal<number>(2);
  readonly newChildEmoji = signal<string>('🐻');
  readonly newChildColor = signal<string>('#0F766E');
  readonly isSavingChild = signal<boolean>(false);

  // Family Prize Challenge Builder state
  readonly showChallengeForm = signal<boolean>(false);
  readonly challengeTitle = signal<string>('3-Day Super Reader Challenge');
  readonly challengeGoalType = signal<ChallengeGoalType>('reading_streak_accuracy');
  readonly challengeTargetCount = signal<number>(3);
  readonly challengeMinAccuracy = signal<number>(90);
  readonly customPrizeInput = signal<string>('');
  readonly isSavingChallenge = signal<boolean>(false);
  readonly challengeNotice = signal<string | null>(null);

  readonly presetPrizes: ChallengePrizeOption[] = [
    { id: 'movie', label: 'Movie Night', emoji: '🎬' },
    { id: 'pizza', label: 'Pizza Night', emoji: '🍕' },
    { id: 'waterpark', label: 'Waterpark Trip', emoji: '🏊' },
    { id: 'icecream', label: 'Ice Cream Outing', emoji: '🍦' },
    { id: 'games', label: 'Extra Game Time', emoji: '🎮' },
    { id: 'park', label: 'Park Adventure', emoji: '🎢' },
    { id: 'book', label: 'Pick a New Book', emoji: '📚' },
  ];

  readonly selectedPrizeOptions = signal<ChallengePrizeOption[]>([
    { id: 'movie', label: 'Movie Night', emoji: '🎬' },
    { id: 'pizza', label: 'Pizza Night', emoji: '🍕' },
    { id: 'waterpark', label: 'Waterpark Trip', emoji: '🏊' },
  ]);

  readonly avatarChoices = ['🦊', '🦉', '🐻', '🐼', '🦁', '🦄', '🐸', '🚀'];
  readonly colorChoices = ['#2563EB', '#0F766E', '#D97706', '#BE123C', '#7C3AED', '#15803D'];
  readonly grades = [
    { value: 0, label: 'Kindergarten (K)' },
    { value: 1, label: 'Grade 1' },
    { value: 2, label: 'Grade 2' },
    { value: 3, label: 'Grade 3' },
    { value: 4, label: 'Grade 4' },
    { value: 5, label: 'Grade 5' },
    { value: 6, label: 'Grade 6' },
  ];

  constructor() {
    effect(() => {
      const unlocked = this.isUnlocked();
      const current = this.activeStudent();
      if (unlocked && current?.id > 0) {
        this.loadAnalytics(current.id);
        this.challengesService.loadChallenges(current.id).subscribe();
        this.loadSpellingStats(current.id);
      }
    });
  }

  ngOnInit(): void {
    if (this.students().length === 0) {
      this.dashboardService.loadStudents().subscribe();
    }
  }

  // PIN Keypad Actions
  pressDigit(digit: string): void {
    if (this.isVerifyingPin() || this.pinDigits().length >= 4) return;
    this.pinError.set(null);
    const next = this.pinDigits() + digit;
    this.pinDigits.set(next);

    if (next.length === 4) {
      this.submitPin(next);
    }
  }

  backspacePin(): void {
    if (this.isVerifyingPin()) return;
    this.pinDigits.update((val) => val.slice(0, -1));
    this.pinError.set(null);
  }

  clearPin(): void {
    if (this.isVerifyingPin()) return;
    this.pinDigits.set('');
    this.pinError.set(null);
  }

  submitPin(pinValue = this.pinDigits()): void {
    if (pinValue.length !== 4 || this.isVerifyingPin()) return;
    this.isVerifyingPin.set(true);
    this.pinError.set(null);

    this.authService.verifyPin(pinValue).subscribe({
      next: () => {
        this.isVerifyingPin.set(false);
        this.pinDigits.set('');
      },
      error: (err) => {
        this.isVerifyingPin.set(false);
        this.pinDigits.set('');
        this.pinError.set(err?.error?.error || 'Incorrect 4-digit PIN. Please try again.');
      },
    });
  }

  lockDashboard(): void {
    this.authService.lockParentDashboard();
    this.showChangePinForm.set(false);
    this.pinUpdateMessage.set(null);
  }

  signOut(): void {
    this.authService.logout(true);
  }

  saveNewPin(): void {
    this.pinUpdateMessage.set(null);
    this.errorMessage.set(null);
    const currentPin = this.currentPinInput().trim();
    const newPin = this.newPinInput().trim();

    if (!/^\d{4}$/.test(currentPin) || !/^\d{4}$/.test(newPin)) {
      this.errorMessage.set('Both current PIN and new PIN must be exactly 4 digits.');
      return;
    }

    this.isUpdatingPin.set(true);
    this.authService.updatePin({ currentPin, newPin }).subscribe({
      next: () => {
        this.isUpdatingPin.set(false);
        this.currentPinInput.set('');
        this.newPinInput.set('');
        this.showChangePinForm.set(false);
        this.pinUpdateMessage.set('Parent PIN updated successfully!');
      },
      error: (err) => {
        this.isUpdatingPin.set(false);
        this.errorMessage.set(err?.error?.error || 'Could not update PIN.');
      },
    });
  }

  selectChild(studentId: number): void {
    this.dashboardService.selectStudent(studentId);
  }

  loadAnalytics(studentId: number): void {
    this.isLoadingAnalytics.set(true);
    this.errorMessage.set(null);

    this.dashboardService.getParentAnalytics(studentId).subscribe({
      next: (data) => {
        this.analytics.set(data);
        this.isLoadingAnalytics.set(false);
      },
      error: (err) => {
        this.isLoadingAnalytics.set(false);
        this.errorMessage.set(
          err?.error?.error ||
            'Could not load parent analytics. Check that MySQL and the API server are running.'
        );
      },
    });
  }

  addChild(): void {
    const trimmed = this.newChildName().trim();
    if (!trimmed) {
      this.errorMessage.set('Please enter your child’s first name.');
      return;
    }

    this.isSavingChild.set(true);
    this.errorMessage.set(null);

    this.dashboardService
      .createStudent({
        name: trimmed,
        gradeLevel: this.newChildGrade(),
        avatarEmoji: this.newChildEmoji(),
        avatarColor: this.newChildColor(),
      })
      .subscribe({
        next: () => {
          this.isSavingChild.set(false);
          this.newChildName.set('');
          this.showAddChildForm.set(false);
        },
        error: (err) => {
          this.isSavingChild.set(false);
          this.errorMessage.set(err?.error?.error || 'Could not create child profile.');
        },
      });
  }

  removeActiveChild(): void {
    const current = this.activeStudent();
    if (this.students().length <= 1) return;

    this.dashboardService.deleteStudent(current.id).subscribe({
      error: (err) => {
        this.errorMessage.set(err?.error?.error || 'Could not delete student profile.');
      },
    });
  }

  setPhonicsStatus(gap: PhonicsGapItem, status: 'active' | 'improving' | 'mastered'): void {
    this.dashboardService.updatePhonicsStatus(gap.id, status).subscribe({
      next: () => {
        this.analytics.update((curr) => {
          if (!curr) return curr;
          return {
            ...curr,
            phonicsGaps: curr.phonicsGaps.map((item) =>
              item.id === gap.id ? { ...item, status } : item
            ),
          };
        });
      },
      error: () => {
        this.errorMessage.set('Could not update phonics status right now.');
      },
    });
  }

  // --- Family Prize Challenges Handlers ---
  applyChallengeTemplate(
    template: 'reading_3d' | 'stars_30' | 'math_5' | 'quests_4' | 'finance_2'
  ): void {
    this.showChallengeForm.set(true);
    this.challengeNotice.set(null);
    if (template === 'reading_3d') {
      this.challengeTitle.set('3-Day Super Reader Challenge');
      this.challengeGoalType.set('reading_streak_accuracy');
      this.challengeTargetCount.set(3);
      this.challengeMinAccuracy.set(90);
    } else if (template === 'stars_30') {
      this.challengeTitle.set('Earn 30 Points for Your Dream Prize!');
      this.challengeGoalType.set('stars_target');
      this.challengeTargetCount.set(30);
    } else if (template === 'math_5') {
      this.challengeTitle.set('Solve 5 Math Practice Sets');
      this.challengeGoalType.set('math_sessions');
      this.challengeTargetCount.set(5);
    } else if (template === 'finance_2') {
      this.challengeTitle.set('Finish 2 Money Smarts Lessons');
      this.challengeGoalType.set('finance_lessons');
      this.challengeTargetCount.set(2);
    } else {
      this.challengeTitle.set('Complete 4 Daily Skill Quests');
      this.challengeGoalType.set('quests_completed');
      this.challengeTargetCount.set(4);
    }
  }

  isPrizeOptionSelected(label: string): boolean {
    return this.selectedPrizeOptions().some(
      (p) => p.label.toLowerCase() === label.toLowerCase()
    );
  }

  togglePrizeOption(option: ChallengePrizeOption): void {
    if (this.isPrizeOptionSelected(option.label)) {
      this.selectedPrizeOptions.update((list) =>
        list.filter((p) => p.label.toLowerCase() !== option.label.toLowerCase())
      );
    } else {
      this.selectedPrizeOptions.update((list) => [...list, option]);
    }
  }

  addCustomPrizeOption(): void {
    const label = this.customPrizeInput().trim();
    if (!label) return;
    if (!this.isPrizeOptionSelected(label)) {
      this.selectedPrizeOptions.update((list) => [
        ...list,
        { id: `custom-${Date.now()}`, label, emoji: '🎁' },
      ]);
    }
    this.customPrizeInput.set('');
  }

  createChallenge(): void {
    const student = this.activeStudent();
    const title = this.challengeTitle().trim();
    const options = this.selectedPrizeOptions();

    this.errorMessage.set(null);
    this.challengeNotice.set(null);

    if (!student?.id) return;
    if (!title) {
      this.errorMessage.set('Please enter a title for the challenge.');
      return;
    }
    if (options.length === 0) {
      this.errorMessage.set('Please pick or add at least 1 prize option for your child.');
      return;
    }

    this.isSavingChallenge.set(true);
    this.challengesService
      .createChallenge(student.id, {
        title,
        goalType: this.challengeGoalType(),
        targetCount: Math.max(1, Number(this.challengeTargetCount() || 1)),
        minAccuracyPct:
          this.challengeGoalType() === 'reading_streak_accuracy'
            ? Math.max(50, Math.min(100, Number(this.challengeMinAccuracy() || 90)))
            : null,
        prizeOptions: options,
      })
      .subscribe({
        next: () => {
          this.isSavingChallenge.set(false);
          this.showChallengeForm.set(false);
          this.challengeNotice.set(
            `🎯 Challenge created for ${student.name}! They can now pick their favorite prize and track progress!`
          );
        },
        error: (err) => {
          this.isSavingChallenge.set(false);
          this.errorMessage.set(err?.error?.error || 'Could not create challenge right now.');
        },
      });
  }

  markChallengeDelivered(ch: FamilyChallenge): void {
    this.challengesService.deliverPrize(ch.id).subscribe({
      next: () => {
        this.challengeNotice.set(`✅ Marked "${ch.selectedPrizeLabel || ch.title}" as delivered!`);
      },
      error: () => {
        this.errorMessage.set('Could not mark prize as delivered.');
      },
    });
  }

  deleteChallenge(ch: FamilyChallenge): void {
    this.challengesService.deleteChallenge(ch.id).subscribe({
      error: () => {
        this.errorMessage.set('Could not delete challenge.');
      },
    });
  }

  // --- Adaptive Spelling Mastery & Weekly School Words ---
  loadSpellingStats(studentId: number): void {
    this.questsService.getSpellingStats(studentId).subscribe({
      next: (stats) => this.spellingStats.set(stats),
      error: () => {},
    });
  }

  addWeeklySpellingWords(): void {
    const student = this.activeStudent();
    const raw = this.customWordsInput().trim();
    if (!student?.id || !raw || this.isSavingCustomWords()) return;

    this.isSavingCustomWords.set(true);
    this.spellingNotice.set(null);
    this.errorMessage.set(null);

    this.questsService.addCustomSpellingWords(student.id, raw).subscribe({
      next: (res) => {
        this.isSavingCustomWords.set(false);
        this.customWordsInput.set('');
        this.spellingStats.set(res.stats);
        this.spellingNotice.set(
          `📝 Added ${res.addedCount} weekly spelling ${res.addedCount === 1 ? 'word' : 'words'} for ${student.name}! They will appear first in the next Audio Spelling Bee.`
        );
      },
      error: (err) => {
        this.isSavingCustomWords.set(false);
        this.errorMessage.set(err?.error?.error || 'Could not add custom spelling words.');
      },
    });
  }

  removeWeeklySpellingWord(word: string): void {
    const student = this.activeStudent();
    if (!student?.id) return;
    this.questsService.deleteCustomSpellingWord(student.id, word).subscribe({
      next: (res) => this.spellingStats.set(res.stats),
      error: () => {
        this.errorMessage.set('Could not remove that word right now.');
      },
    });
  }

  masteryBand(score: number): 'high' | 'mid' | 'low' {
    if (score >= 80) return 'high';
    if (score >= 55) return 'mid';
    return 'low';
  }

  gradeLabel(level: number): string {
    return formatGradeLabel(level);
  }
}
