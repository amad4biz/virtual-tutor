import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import {
  BillingStatusResponse,
  ChallengeGoalType,
  ChallengePrizeOption,
  EmailUpdateFrequency,
  FamilyChallenge,
  FamilyTodaySummaryResponse,
  IslamicOverviewResponse,
  ParentDashboardAnalytics,
  PhonicsGapItem,
  ReadingCheckMode,
  SpellingStatsResponse,
  StudentDailyActivityResponse,
  formatGradeLabel,
} from '../../core/models/tutor.models';
import { DailyActivityCardComponent } from './daily-activity-card/daily-activity-card.component';
import { AuthService } from '../../core/services/auth.service';
import { BillingService } from '../../core/services/billing.service';
import { ChallengesService } from '../../core/services/challenges.service';
import { DashboardService } from '../../core/services/dashboard.service';
import { IslamicService } from '../../core/services/islamic.service';
import { PlatformConfigService } from '../../core/services/platform-config.service';
import { QuestsService } from '../../core/services/quests.service';

@Component({
  selector: 'app-parent-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, DailyActivityCardComponent],
  templateUrl: './parent-dashboard.component.html',
  styleUrl: './parent-dashboard.component.css',
})
export class ParentDashboardComponent implements OnInit {
  readonly authService = inject(AuthService);
  readonly dashboardService = inject(DashboardService);
  readonly challengesService = inject(ChallengesService);
  private readonly questsService = inject(QuestsService);
  private readonly billingService = inject(BillingService);
  private readonly islamicService = inject(IslamicService);
  private readonly platformConfig = inject(PlatformConfigService);
  private readonly route = inject(ActivatedRoute);

  readonly parent = this.authService.parent;
  readonly enableDemoMode = environment.enableDemoMode;
  readonly isAdminOrOwner = computed<boolean>(() => {
    const role = this.parent()?.role;
    return role === 'owner' || role === 'admin';
  });
  readonly isTeacher = computed<boolean>(() => this.parent()?.role === 'teacher');
  readonly showIslamicOptInToggle = computed<boolean>(
    () =>
      this.isAdminOrOwner() ||
      (this.platformConfig.isModuleEnabled('islamic_studies') &&
        this.platformConfig.isIslamicSelfOptIn())
  );
  readonly familyIslamicEnabled = computed<boolean>(() =>
    Boolean(this.parent()?.islamicStudiesEnabled)
  );
  readonly showCodingOptInToggle = computed<boolean>(
    () => this.isAdminOrOwner() || this.platformConfig.isModuleEnabled('coding')
  );
  readonly familyCodingEnabled = computed<boolean>(() =>
    Boolean(this.parent()?.codingEnabled)
  );
  readonly isSavingCodingOptIn = signal<boolean>(false);
  readonly codingOptInNotice = signal<string | null>(null);
  readonly profileSwitchPinRequired = computed<boolean>(() => {
    const p = this.parent();
    if (!p) return true;
    if (p.profileSwitchPinRequired !== undefined) return Boolean(p.profileSwitchPinRequired);
    return p.role !== 'teacher';
  });
  readonly isSavingProfilePinPref = signal<boolean>(false);
  readonly profilePinPrefNotice = signal<string | null>(null);
  readonly showIslamicAssignCard = computed<boolean>(
    () =>
      this.isAdminOrOwner() ||
      (this.platformConfig.isModuleEnabled('islamic_studies') && this.familyIslamicEnabled())
  );
  readonly isSavingIslamicOptIn = signal<boolean>(false);
  readonly islamicOptInNotice = signal<string | null>(null);

  // Islamic Studies per-child assignment state
  readonly islamicOverview = signal<IslamicOverviewResponse | null>(null);
  readonly assignedSurahNumber = signal<string>('');
  readonly assignedLessonSlug = signal<string>('');
  readonly assignedPhraseId = signal<string>('');
  readonly assignedQaidaId = signal<string>('');
  readonly assignablePhraseOptions = computed(() => {
    const lessons = this.islamicOverview()?.lessons || [];
    const selectedSlug = this.assignedLessonSlug().trim();
    const targetLesson = selectedSlug
      ? lessons.find((l) => l.slug === selectedSlug)
      : lessons.find((l) => l.slug === 'g16-how-to-pray-step-by-step');
    const lines = targetLesson?.repeatLines || [];
    return lines.map((ln) => ({
      id: ln.id,
      lessonSlug: targetLesson!.slug,
      label: ln.positionLabel
        ? `${ln.positionLabel} — ${ln.transliteration.slice(0, 38)}${ln.transliteration.length > 38 ? '…' : ''}`
        : `Line ${ln.step}: ${ln.transliteration}`,
    }));
  });
  readonly assignedNote = signal<string>('');
  readonly assignedDailyGoal = signal<1 | 2>(1);
  readonly assignedReciterId = signal<string>('husary_muallim');
  readonly lockIslamicAssignment = signal<boolean>(false);
  readonly isSavingIslamicAssign = signal<boolean>(false);
  readonly islamicAssignNotice = signal<string | null>(null);
  readonly isUnlocked = this.authService.parentPinUnlocked;
  readonly students = this.dashboardService.students;
  readonly activeStudent = this.dashboardService.activeStudent;
  readonly challenges = this.challengesService.challenges;

  // 4-Digit PIN Gate state
  readonly pinDigits = signal<string>('');
  readonly isVerifyingPin = signal<boolean>(false);
  readonly pinError = signal<string | null>(null);
  readonly keypadNumbers = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  // Forgot PIN (reset via account password) state
  readonly showForgotPinForm = signal<boolean>(false);
  readonly forgotPinPassword = signal<string>('');
  readonly forgotPinNewPin = signal<string>('');
  readonly isResettingPin = signal<boolean>(false);

  // Email verification & COPPA data rights state
  readonly isSendingVerify = signal<boolean>(false);
  readonly verifyNotice = signal<string | null>(null);
  readonly isExportingData = signal<boolean>(false);
  readonly showDeleteAccountModal = signal<boolean>(false);
  readonly deleteAccountPassword = signal<string>('');
  readonly deleteAccountPin = signal<string>('');
  readonly deleteAccountError = signal<string | null>(null);
  readonly isDeletingAccount = signal<boolean>(false);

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

  // Daily Activity Log & Family Today pulse state
  readonly dailyActivity = signal<StudentDailyActivityResponse | null>(null);
  readonly isLoadingDailyActivity = signal<boolean>(false);
  readonly dailyActivityRange = signal<7 | 14 | 30>(14);
  readonly familyToday = signal<FamilyTodaySummaryResponse | null>(null);

  // Adaptive Spelling Mastery & Weekly School Word List state
  readonly spellingStats = signal<SpellingStatsResponse | null>(null);
  readonly customWordsInput = signal<string>('');
  readonly isSavingCustomWords = signal<boolean>(false);
  readonly spellingNotice = signal<string | null>(null);

  // Add Child / Student form state
  readonly showAddChildForm = signal<boolean>(false);
  readonly newChildName = signal<string>('');
  readonly newChildGrade = signal<number>(2);
  readonly newChildGroup = signal<string>('');
  readonly newChildEmoji = signal<string>('🐻');
  readonly newChildColor = signal<string>('#0F766E');

  // Bulk Add Students state (Teachers)
  readonly showBulkAddForm = signal<boolean>(false);
  readonly bulkStudentNames = signal<string>('');
  readonly bulkDefaultGrade = signal<number>(3);
  readonly bulkClassroomGroup = signal<string>('');
  readonly isBulkSaving = signal<boolean>(false);

  // Edit active child profile state (name, grade, group, avatar, color)
  readonly showEditChildForm = signal<boolean>(false);
  readonly editChildName = signal<string>('');
  readonly editChildGroup = signal<string>('');
  readonly editChildEmoji = signal<string>('🦉');
  readonly editChildColor = signal<string>('#2563EB');
  readonly isSavingChildProfile = signal<boolean>(false);
  readonly childProfileMessage = signal<string | null>(null);
  readonly isSavingChild = signal<boolean>(false);

  // Confirm Remove Child PIN Modal state
  readonly showRemoveChildModal = signal<boolean>(false);
  readonly removeConfirmPin = signal<string>('');
  readonly removeConfirmError = signal<string | null>(null);
  readonly isRemovingChild = signal<boolean>(false);

  // Edit active child grade state (Parent-only)
  readonly editChildGrade = signal<number>(this.activeStudent().gradeLevel);
  readonly isSavingGrade = signal<boolean>(false);
  readonly gradeUpdateMessage = signal<string | null>(null);

  // Edit active child read-aloud check mode state (Parent-only)
  readonly isSavingReadingMode = signal<boolean>(false);
  readonly readingModeNotice = signal<string | null>(null);
  readonly markingAyatKey = signal<string | null>(null);

  // Simple Parent/Teacher Progress Email Opt-In + up to 2 Extra Recipient Emails
  readonly emailOptIn = signal<boolean>(false);
  readonly emailFrequency = signal<Exclude<EmailUpdateFrequency, 'off'>>('weekly');
  readonly globalEmailEnabled = signal<boolean>(false);
  readonly isSavingEmailOptIn = signal<boolean>(false);
  readonly emailOptInNotice = signal<string | null>(null);
  readonly extraRecipientEmails = signal<string[]>([]);
  readonly newExtraEmailInput = signal<string>('');
  readonly extraEmailError = signal<string | null>(null);
  private emailPrefsLoaded = false;

  // Family Subscription & Stripe Billing state
  readonly billingStatus = signal<BillingStatusResponse | null>(null);
  readonly billingNotice = signal<string | null>(null);
  readonly isStartingCheckout = signal<boolean>(false);
  readonly isOpeningPortal = signal<boolean>(false);

  readonly readingCheckModeOptions: {
    value: ReadingCheckMode;
    emoji: string;
    label: string;
    description: string;
  }[] = [
    {
      value: 'auto_on_stop',
      emoji: '⚡',
      label: 'Auto-Check on Stop',
      description: 'Child taps Stop when finished and reading checks right away.',
    },
    {
      value: 'hands_free',
      emoji: '🪄',
      label: 'Hands-Free Auto-Finish',
      description: 'Auto-detects the end of the story with a 3-sec countdown, then checks automatically.',
    },
    {
      value: 'manual',
      emoji: '✋',
      label: 'Manual (Review First)',
      description: 'Child taps Stop, can replay or re-record, then taps Check My Reading.',
    },
  ];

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

  private lastDashboardLoadKey = '';

  constructor() {
    effect(() => {
      const unlocked = this.isUnlocked();
      const current = this.activeStudent();
      if (current?.id > 0) {
        this.editChildGrade.set(current.gradeLevel);
      }
      if (unlocked) {
        if (!this.emailPrefsLoaded) {
          this.emailPrefsLoaded = true;
          this.loadEmailPreferences();
          this.loadBillingStatus();
          this.loadFamilyToday();
        }
        if (current?.id > 0) {
          const loadKey = `${current.id}:${current.gradeLevel}:${current.starsTotal}:${current.currentStreakDays}`;
          if (loadKey !== this.lastDashboardLoadKey) {
            this.lastDashboardLoadKey = loadKey;
            this.loadAnalytics(current.id);
            this.loadDailyActivity(current.id, this.dailyActivityRange());
            this.loadSpellingStats(current.id);
            if (this.showIslamicAssignCard()) {
              this.loadIslamicOverview(current.id);
            }
          }
        } else {
          this.lastDashboardLoadKey = '';
          this.analytics.set(null);
          this.dailyActivity.set(null);
          this.spellingStats.set(null);
          this.islamicOverview.set(null);
        }
      } else {
        this.lastDashboardLoadKey = '';
        this.emailPrefsLoaded = false;
        this.dailyActivity.set(null);
        this.familyToday.set(null);
      }
    });
  }

  ngOnInit(): void {
    const billingResult = this.route.snapshot.queryParamMap.get('billing');
    if (billingResult === 'success') {
      this.billingNotice.set('🎉 Welcome to Family Pro! Your subscription is active.');
    } else if (billingResult === 'canceled') {
      this.billingNotice.set('Checkout was canceled — no charge was made.');
    }
    if (this.students().length === 0) {
      this.dashboardService.loadStudents().subscribe();
    }
  }

  // PIN Keypad Actions

  toggleProfileSwitchPinRequired(enabled: boolean): void {
    if (this.isSavingProfilePinPref()) return;
    this.isSavingProfilePinPref.set(true);
    this.profilePinPrefNotice.set(null);
    this.errorMessage.set(null);

    this.authService.updateFamilyPreferences({ profileSwitchPinRequired: enabled }).subscribe({
      next: () => {
        this.isSavingProfilePinPref.set(false);
        this.profilePinPrefNotice.set(
          enabled ? 'Parent PIN required to switch profiles' : 'Open profile switching'
        );
      },
      error: (err) => {
        this.isSavingProfilePinPref.set(false);
        this.errorMessage.set(
          err?.error?.error || 'Could not update profile switch lock right now.'
        );
      },
    });
  }

  toggleFamilyCodingOptIn(enabled: boolean): void {
    if (this.isSavingCodingOptIn()) return;
    this.isSavingCodingOptIn.set(true);
    this.codingOptInNotice.set(null);
    this.errorMessage.set(null);

    this.authService.updateFamilyPreferences({ codingEnabled: enabled }).subscribe({
      next: () => {
        this.isSavingCodingOptIn.set(false);
        this.codingOptInNotice.set(enabled ? 'Enabled for your family' : 'Hidden for your family');
      },
      error: (err) => {
        this.isSavingCodingOptIn.set(false);
        this.errorMessage.set(
          err?.error?.error || 'Could not update Code Lab preference right now.'
        );
      },
    });
  }

  toggleFamilyIslamicOptIn(enabled: boolean): void {
    if (this.isSavingIslamicOptIn()) return;
    this.isSavingIslamicOptIn.set(true);
    this.islamicOptInNotice.set(null);
    this.errorMessage.set(null);

    this.authService.updateFamilyPreferences({ islamicStudiesEnabled: enabled }).subscribe({
      next: () => {
        this.isSavingIslamicOptIn.set(false);
        this.islamicOptInNotice.set(enabled ? 'Enabled for your family' : 'Hidden for your family');
        const studentId = this.activeStudent()?.id;
        if (enabled && studentId) {
          this.loadIslamicOverview(studentId);
        }
      },
      error: (err) => {
        this.isSavingIslamicOptIn.set(false);
        this.errorMessage.set(
          err?.error?.error || 'Could not update Islamic Studies preference right now.'
        );
      },
    });
  }

  loadIslamicOverview(studentId: number): void {
    this.islamicService.getOverview(studentId).subscribe({
      next: (data) => {
        this.islamicOverview.set(data);
        this.assignedSurahNumber.set(
          data.settings.assignedSurahNumber ? String(data.settings.assignedSurahNumber) : ''
        );
        this.assignedLessonSlug.set(data.settings.assignedLessonSlug || '');
        this.assignedPhraseId.set(data.settings.assignedPhraseId || '');
        this.assignedQaidaId.set(data.settings.assignedQaidaId || '');
        this.assignedNote.set(data.settings.assignedNote || '');
        this.assignedDailyGoal.set(data.settings.dailyAyatGoal === 2 ? 2 : 1);
        this.assignedReciterId.set(data.settings.reciterId || 'husary_muallim');
        this.lockIslamicAssignment.set(Boolean(data.settings.lockAssignment));
      },
      error: () => {
        this.islamicOverview.set(null);
      },
    });
  }

  onAssignedLessonChange(slug: string): void {
    this.assignedLessonSlug.set(slug);
    const currentPhrase = this.assignedPhraseId().trim();
    if (!currentPhrase) return;
    const lesson = (this.islamicOverview()?.lessons || []).find((l) => l.slug === slug);
    const stillValid = Boolean(lesson?.repeatLines?.some((ln) => ln.id === currentPhrase));
    if (!stillValid) {
      this.assignedPhraseId.set('');
    }
  }

  onAssignedPhraseChange(phraseId: string): void {
    this.assignedPhraseId.set(phraseId);
    if (phraseId && !this.assignedLessonSlug().trim()) {
      const match = this.assignablePhraseOptions().find((opt) => opt.id === phraseId);
      if (match) {
        this.assignedLessonSlug.set(match.lessonSlug);
      }
    }
  }

  saveIslamicAssignment(): void {
    const student = this.activeStudent();
    if (!student?.id || this.isSavingIslamicAssign()) return;
    this.isSavingIslamicAssign.set(true);
    this.islamicAssignNotice.set(null);
    this.errorMessage.set(null);

    const surahVal = this.assignedSurahNumber().trim();
    this.islamicService
      .saveParentAssignment({
        studentId: student.id,
        assignedSurahNumber: surahVal ? Number(surahVal) : null,
        assignedLessonSlug: this.assignedLessonSlug().trim() || null,
        assignedPhraseId: this.assignedPhraseId().trim() || null,
        assignedQaidaId: this.assignedQaidaId().trim() || null,
        assignedNote: this.assignedNote().trim(),
        dailyAyatGoal: this.assignedDailyGoal(),
        reciterId: this.assignedReciterId(),
        lockAssignment: this.lockIslamicAssignment(),
      })
      .subscribe({
        next: (res) => {
          this.isSavingIslamicAssign.set(false);
          this.islamicOverview.update((curr) =>
            curr
              ? {
                  ...curr,
                  settings: res.settings,
                  assignment: res.assignment,
                  hifz: { ...curr.hifz, mission: res.mission },
                }
              : curr
          );
          this.islamicAssignNotice.set(
            `✅ Saved Islamic Studies assignment for ${student.name}! They will see it pinned at the top of 🌙 Islam.`
          );
        },
        error: (err) => {
          this.isSavingIslamicAssign.set(false);
          this.errorMessage.set(
            err?.error?.error || 'Could not save Islamic assignment right now.'
          );
        },
      });
  }

  clearIslamicAssignment(): void {
    this.assignedSurahNumber.set('');
    this.assignedLessonSlug.set('');
    this.assignedPhraseId.set('');
    this.assignedQaidaId.set('');
    this.assignedNote.set('');
    this.lockIslamicAssignment.set(false);
    this.saveIslamicAssignment();
  }

  markStudentAyatMemorized(surahNumber: number, ayahNumber: number, isReview: boolean): void {
    const student = this.activeStudent();
    if (!student?.id || this.markingAyatKey() !== null) return;

    const key = `${surahNumber}:${ayahNumber}`;
    this.markingAyatKey.set(key);
    this.islamicAssignNotice.set(null);
    this.errorMessage.set(null);

    this.islamicService
      .completeHifzAyat({
        studentId: student.id,
        surahNumber,
        ayahNumber,
        repetitions: 3,
        isReview,
      })
      .subscribe({
        next: (res) => {
          this.markingAyatKey.set(null);
          this.dashboardService.loadStudents().subscribe();
          this.loadIslamicOverview(student.id);
          this.loadDailyActivity(student.id, this.dailyActivityRange());
          this.loadFamilyToday();
          this.islamicAssignNotice.set(
            res.surahCompletedNow
              ? `🏆 MashaAllah! Marked Ayat ${ayahNumber} memorized — ${student.name} completed the Surah (+${res.starsAwarded} ⭐)!`
              : `✅ Marked Ayat ${ayahNumber} ${isReview ? 'reviewed' : 'memorized'} for ${student.name} (+${res.starsAwarded} ⭐).`
          );
        },
        error: (err) => {
          this.markingAyatKey.set(null);
          this.errorMessage.set(
            err?.error?.error || 'Could not update Hifz memorization status right now.'
          );
        },
      });
  }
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

  resetForgottenPin(): void {
    this.pinError.set(null);
    const currentPassword = this.forgotPinPassword();
    const newPin = this.forgotPinNewPin().trim();
    if (!currentPassword || !/^\d{4}$/.test(newPin)) {
      this.pinError.set('Enter your account password and a new 4-digit PIN.');
      return;
    }

    this.isResettingPin.set(true);
    this.authService.updatePin({ currentPassword, newPin }).subscribe({
      next: () => {
        this.isResettingPin.set(false);
        this.forgotPinPassword.set('');
        this.forgotPinNewPin.set('');
        this.showForgotPinForm.set(false);
        this.pinUpdateMessage.set('Parent PIN reset and unlocked!');
      },
      error: (err) => {
        this.isResettingPin.set(false);
        this.pinError.set(err?.error?.error || 'Could not reset PIN. Check your account password.');
      },
    });
  }

  resendVerificationEmail(): void {
    if (this.isSendingVerify()) return;
    this.isSendingVerify.set(true);
    this.verifyNotice.set(null);
    this.errorMessage.set(null);

    this.authService.resendVerificationEmail().subscribe({
      next: (res) => {
        this.isSendingVerify.set(false);
        this.verifyNotice.set(res.message);
      },
      error: (err) => {
        this.isSendingVerify.set(false);
        this.errorMessage.set(err?.error?.error || 'Could not send verification email right now.');
      },
    });
  }

  downloadFamilyData(): void {
    if (this.isExportingData()) return;
    this.isExportingData.set(true);
    this.errorMessage.set(null);

    this.dashboardService.exportFamilyData().subscribe({
      next: (blob) => {
        this.isExportingData.set(false);
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'tutor-balal-family-data.json';
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      error: (err) => {
        this.isExportingData.set(false);
        this.errorMessage.set(err?.error?.error || 'Could not export family data right now.');
      },
    });
  }

  openDeleteAccountModal(): void {
    this.deleteAccountPassword.set('');
    this.deleteAccountPin.set('');
    this.deleteAccountError.set(null);
    this.showDeleteAccountModal.set(true);
  }

  cancelDeleteAccount(): void {
    if (this.isDeletingAccount()) return;
    this.showDeleteAccountModal.set(false);
    this.deleteAccountPassword.set('');
    this.deleteAccountPin.set('');
    this.deleteAccountError.set(null);
  }

  confirmDeleteAccount(): void {
    if (this.isDeletingAccount()) return;
    const password = this.deleteAccountPassword();
    const pin = this.deleteAccountPin().trim();
    if (!password || !/^\d{4}$/.test(pin)) {
      this.deleteAccountError.set('Enter both your account password and 4-digit Parent PIN.');
      return;
    }

    this.isDeletingAccount.set(true);
    this.deleteAccountError.set(null);

    this.authService.deleteAccount(password, pin).subscribe({
      next: () => {
        this.isDeletingAccount.set(false);
        this.showDeleteAccountModal.set(false);
      },
      error: (err) => {
        this.isDeletingAccount.set(false);
        this.deleteAccountPin.set('');
        this.deleteAccountError.set(
          err?.error?.error || 'Could not delete account. Verify your password and PIN.'
        );
      },
    });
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
    this.gradeUpdateMessage.set(null);
    this.readingModeNotice.set(null);
    this.dashboardService.selectStudent(studentId);
  }

  activeReadingCheckMode(): ReadingCheckMode {
    return this.activeStudent().readingCheckMode || 'auto_on_stop';
  }

  setReadingCheckMode(mode: ReadingCheckMode): void {
    const current = this.activeStudent();
    if (!current || current.id <= 0 || this.activeReadingCheckMode() === mode || this.isSavingReadingMode()) {
      return;
    }

    this.isSavingReadingMode.set(true);
    this.errorMessage.set(null);
    this.readingModeNotice.set(null);

    this.dashboardService.updateStudent(current.id, { readingCheckMode: mode }).subscribe({
      next: (updated) => {
        this.isSavingReadingMode.set(false);
        const opt = this.readingCheckModeOptions.find((o) => o.value === mode);
        this.readingModeNotice.set(
          `${updated.name}’s Reading Coach is now set to "${opt?.label || mode}".`
        );
      },
      error: (err) => {
        this.isSavingReadingMode.set(false);
        this.errorMessage.set(err?.error?.error || 'Could not update reading check mode.');
      },
    });
  }

  saveActiveChildGrade(): void {
    const current = this.activeStudent();
    const nextGrade = this.editChildGrade();
    if (!current || current.id <= 0 || nextGrade === current.gradeLevel || this.isSavingGrade()) {
      return;
    }

    this.isSavingGrade.set(true);
    this.errorMessage.set(null);
    this.gradeUpdateMessage.set(null);

    this.dashboardService.updateStudent(current.id, { gradeLevel: nextGrade }).subscribe({
      next: (updated) => {
        this.isSavingGrade.set(false);
        this.editChildGrade.set(updated.gradeLevel);
        this.gradeUpdateMessage.set(
          `${updated.name}’s grade level is now locked to ${this.gradeLabel(updated.gradeLevel)}.`
        );
      },
      error: (err) => {
        this.isSavingGrade.set(false);
        this.errorMessage.set(err?.error?.error || 'Could not update grade level.');
      },
    });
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

  loadDailyActivity(studentId: number, days: 7 | 14 | 30 = this.dailyActivityRange()): void {
    this.isLoadingDailyActivity.set(true);
    this.dashboardService.getStudentDailyActivity(studentId, days).subscribe({
      next: (data) => {
        if (this.activeStudent().id === studentId) {
          this.dailyActivity.set(data);
        }
        this.isLoadingDailyActivity.set(false);
      },
      error: () => {
        this.isLoadingDailyActivity.set(false);
      },
    });
  }

  onDailyRangeChange(days: 7 | 14 | 30): void {
    this.dailyActivityRange.set(days);
    const current = this.activeStudent();
    if (current?.id > 0) {
      this.loadDailyActivity(current.id, days);
    }
  }

  loadFamilyToday(): void {
    this.dashboardService.getFamilyTodaySummary().subscribe({
      next: (summary) => this.familyToday.set(summary),
      error: () => {},
    });
  }

  todayCountForChild(studentId: number): number | null {
    const summary = this.familyToday();
    if (!summary) return null;
    const entry = summary.byStudentId[String(studentId)];
    return entry ? entry.activitiesToday : 0;
  }

  addChild(): void {
    const trimmed = this.newChildName().trim();
    if (!trimmed) {
      this.errorMessage.set(
        this.isTeacher() ? 'Please enter the student’s first name.' : 'Please enter your child’s first name.'
      );
      return;
    }

    this.isSavingChild.set(true);
    this.errorMessage.set(null);

    this.dashboardService
      .createStudent({
        name: trimmed,
        gradeLevel: this.newChildGrade(),
        classroomGroup: this.newChildGroup().trim() || undefined,
        avatarEmoji: this.newChildEmoji(),
        avatarColor: this.newChildColor(),
      })
      .subscribe({
        next: (created) => {
          this.isSavingChild.set(false);
          this.newChildName.set('');
          this.newChildGroup.set('');
          this.showAddChildForm.set(false);
          this.childProfileMessage.set(`Added ${created.name} (${this.gradeLabel(created.gradeLevel)}).`);
        },
        error: (err) => {
          this.isSavingChild.set(false);
          this.errorMessage.set(
            err?.error?.error || (this.isTeacher() ? 'Could not create student profile.' : 'Could not create child profile.')
          );
        },
      });
  }

  toggleAddChildForm(): void {
    const next = !this.showAddChildForm();
    this.showEditChildForm.set(false);
    this.showBulkAddForm.set(false);
    this.childProfileMessage.set(null);
    this.errorMessage.set(null);
    this.showAddChildForm.set(next);

    if (next && typeof document !== 'undefined') {
      setTimeout(() => {
        const box = document.getElementById('addChildFormBox');
        box?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        const input = document.getElementById('childName') as HTMLInputElement | null;
        input?.focus();
      }, 30);
    }
  }

  toggleBulkAddForm(): void {
    const next = !this.showBulkAddForm();
    this.showAddChildForm.set(false);
    this.showEditChildForm.set(false);
    this.childProfileMessage.set(null);
    this.errorMessage.set(null);
    this.showBulkAddForm.set(next);
  }

  addStudentsBulk(): void {
    const names = this.bulkStudentNames()
      .split(/[\r\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (names.length === 0) {
      this.errorMessage.set('Enter at least one student name (one per line or comma-separated).');
      return;
    }

    this.isBulkSaving.set(true);
    this.errorMessage.set(null);
    this.childProfileMessage.set(null);

    const payload = names.map((name) => ({
      name,
      gradeLevel: this.bulkDefaultGrade(),
      classroomGroup: this.bulkClassroomGroup().trim() || undefined,
    }));

    this.dashboardService
      .createStudentsBulk(payload, this.bulkDefaultGrade(), this.bulkClassroomGroup().trim() || undefined)
      .subscribe({
        next: (created) => {
          this.isBulkSaving.set(false);
          this.bulkStudentNames.set('');
          this.showBulkAddForm.set(false);
          this.childProfileMessage.set(
            `Added ${created.length} student${created.length === 1 ? '' : 's'} to your classroom roster!`
          );
        },
        error: (err) => {
          this.isBulkSaving.set(false);
          this.errorMessage.set(err?.error?.error || 'Could not bulk-add students right now.');
        },
      });
  }

  openEditChildForm(): void {
    const current = this.activeStudent();
    if (!current || current.id <= 0) return;
    if (this.showEditChildForm()) {
      this.showEditChildForm.set(false);
      return;
    }
    this.editChildName.set(current.name);
    this.editChildGrade.set(current.gradeLevel);
    this.editChildGroup.set(current.classroomGroup || '');
    this.editChildEmoji.set(current.avatarEmoji || '🦉');
    this.editChildColor.set(current.avatarColor || '#2563EB');
    this.childProfileMessage.set(null);
    this.showAddChildForm.set(false);
    this.showBulkAddForm.set(false);
    this.showEditChildForm.set(true);
  }

  saveActiveChildProfile(): void {
    const current = this.activeStudent();
    const trimmed = this.editChildName().trim();
    if (!current || current.id <= 0 || this.isSavingChildProfile()) return;
    if (!trimmed) {
      this.errorMessage.set(
        this.isTeacher() ? 'Please enter the student’s first name.' : 'Please enter your child’s first name.'
      );
      return;
    }

    this.isSavingChildProfile.set(true);
    this.errorMessage.set(null);
    this.childProfileMessage.set(null);

    this.dashboardService
      .updateStudent(current.id, {
        name: trimmed,
        gradeLevel: this.editChildGrade(),
        classroomGroup: this.editChildGroup().trim() || null,
        avatarEmoji: this.editChildEmoji(),
        avatarColor: this.editChildColor(),
      })
      .subscribe({
        next: (updated) => {
          this.isSavingChildProfile.set(false);
          this.showEditChildForm.set(false);
          this.childProfileMessage.set(
            `Updated ${updated.name}’s profile (${this.gradeLabel(updated.gradeLevel)}).`
          );
        },
        error: (err) => {
          this.isSavingChildProfile.set(false);
          this.errorMessage.set(err?.error?.error || 'Could not update child profile.');
        },
      });
  }

  openRemoveChildModal(): void {
    if (this.activeStudent().id <= 0) return;
    this.removeConfirmPin.set('');
    this.removeConfirmError.set(null);
    this.showRemoveChildModal.set(true);
  }

  cancelRemoveChild(): void {
    if (this.isRemovingChild()) return;
    this.showRemoveChildModal.set(false);
    this.removeConfirmPin.set('');
    this.removeConfirmError.set(null);
  }

  confirmRemoveActiveChild(): void {
    const current = this.activeStudent();
    if (current.id <= 0 || this.isRemovingChild()) return;

    const pin = this.removeConfirmPin().trim();
    if (!/^\d{4}$/.test(pin)) {
      this.removeConfirmError.set('Enter your 4-digit Parent PIN to confirm.');
      return;
    }

    this.isRemovingChild.set(true);
    this.removeConfirmError.set(null);

    this.dashboardService.deleteStudent(current.id, pin).subscribe({
      next: () => {
        this.isRemovingChild.set(false);
        this.showRemoveChildModal.set(false);
        this.removeConfirmPin.set('');
        this.removeConfirmError.set(null);
      },
      error: (err) => {
        this.isRemovingChild.set(false);
        this.removeConfirmPin.set('');
        this.removeConfirmError.set(
          err?.error?.error || 'Incorrect 4-digit Parent PIN. Profile was not removed.'
        );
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

  // --- Simple Parent Progress Email Opt-In ---
  loadEmailPreferences(): void {
    this.dashboardService.getEmailPreferences().subscribe({
      next: (res) => {
        this.globalEmailEnabled.set(Boolean(res.globalEmailEnabled));
        this.emailOptIn.set(Boolean(res.preferences.enabled));
        this.emailFrequency.set(res.preferences.frequency === 'daily' ? 'daily' : 'weekly');
        this.hydrateExtraRecipientEmails(res.preferences.recipientEmails);
      },
      error: () => {
        // Non-blocking if backend hasn't restarted yet
      },
    });
  }

  private hydrateExtraRecipientEmails(rawRecipients: string | null | undefined): void {
    const primary = String(this.parent()?.email || '').trim().toLowerCase();
    const list = String(rawRecipients || '')
      .split(/[,;\s]+/)
      .map((e) => e.trim().toLowerCase())
      .filter((e) => Boolean(e) && e !== primary);
    this.extraRecipientEmails.set([...new Set(list)].slice(0, 2));
  }

  private buildRecipientEmailsString(extras: string[] = this.extraRecipientEmails()): string {
    const primary = String(this.parent()?.email || '').trim().toLowerCase();
    const all = [primary, ...extras].filter(Boolean);
    return [...new Set(all)].slice(0, 3).join(', ');
  }

  addExtraRecipientEmail(): void {
    this.extraEmailError.set(null);
    const candidate = this.newExtraEmailInput().trim().toLowerCase();
    const primary = String(this.parent()?.email || '').trim().toLowerCase();
    const current = this.extraRecipientEmails();

    if (!candidate || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidate)) {
      this.extraEmailError.set('Please enter a valid email address.');
      return;
    }
    if (candidate === primary || current.includes(candidate)) {
      this.extraEmailError.set('That email is already receiving progress updates.');
      return;
    }
    if (current.length >= 2) {
      this.extraEmailError.set('You can add up to 2 extra email addresses.');
      return;
    }

    const nextExtras = [...current, candidate];
    this.newExtraEmailInput.set('');
    this.saveParentEmailOptIn(true, this.emailFrequency(), nextExtras, 'Added email');
  }

  removeExtraRecipientEmail(emailToRemove: string): void {
    this.extraEmailError.set(null);
    const nextExtras = this.extraRecipientEmails().filter((e) => e !== emailToRemove);
    this.saveParentEmailOptIn(this.emailOptIn(), this.emailFrequency(), nextExtras, 'Updated recipients');
  }

  toggleParentEmailOptIn(enabled: boolean): void {
    this.saveParentEmailOptIn(enabled, this.emailFrequency());
  }

  changeParentEmailFrequency(freq: 'daily' | 'weekly'): void {
    this.emailFrequency.set(freq);
    if (this.emailOptIn()) {
      this.saveParentEmailOptIn(true, freq);
    }
  }

  private saveParentEmailOptIn(
    enabled: boolean,
    frequency: 'daily' | 'weekly',
    overrideExtras?: string[],
    customNotice?: string
  ): void {
    if (this.isSavingEmailOptIn()) return;
    this.isSavingEmailOptIn.set(true);
    this.emailOptInNotice.set(null);
    this.errorMessage.set(null);

    const timezone =
      typeof Intl !== 'undefined'
        ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/New_York'
        : 'America/New_York';

    const recipientEmails = this.buildRecipientEmailsString(overrideExtras);

    this.dashboardService
      .saveEmailPreferences({
        enabled,
        frequency: enabled ? frequency : 'off',
        timezone,
        recipientEmails,
      })
      .subscribe({
        next: (res) => {
          this.isSavingEmailOptIn.set(false);
          this.globalEmailEnabled.set(Boolean(res.globalEmailEnabled));
          this.emailOptIn.set(Boolean(res.preferences.enabled));
          this.hydrateExtraRecipientEmails(res.preferences.recipientEmails);
          this.emailOptInNotice.set(customNotice || (enabled ? 'Subscribed' : 'Unsubscribed'));
        },
        error: (err) => {
          this.isSavingEmailOptIn.set(false);
          this.errorMessage.set(err?.error?.error || 'Could not update email opt-in preference.');
        },
      });
  }

  // --- Family Subscription & Stripe Billing ---
  loadBillingStatus(): void {
    this.billingService.getStatus().subscribe({
      next: (status) => this.billingStatus.set(status),
      error: () => {},
    });
  }

  startUpgrade(interval: 'monthly' | 'annual'): void {
    if (this.isStartingCheckout()) return;
    this.isStartingCheckout.set(true);
    this.errorMessage.set(null);

    this.billingService.createCheckoutSession(interval).subscribe({
      next: (res) => {
        this.isStartingCheckout.set(false);
        if (res.url) {
          window.location.href = res.url;
        }
      },
      error: (err) => {
        this.isStartingCheckout.set(false);
        this.errorMessage.set(
          err?.error?.error || 'Stripe checkout is not configured yet. Add STRIPE_* keys to .env.'
        );
      },
    });
  }

  openBillingPortal(): void {
    if (this.isOpeningPortal()) return;
    this.isOpeningPortal.set(true);
    this.errorMessage.set(null);

    this.billingService.createPortalSession().subscribe({
      next: (res) => {
        this.isOpeningPortal.set(false);
        if (res.url) {
          window.location.href = res.url;
        }
      },
      error: (err) => {
        this.isOpeningPortal.set(false);
        this.errorMessage.set(err?.error?.error || 'Could not open Stripe billing portal right now.');
      },
    });
  }

  billingPlanLabel(tier: BillingStatusResponse['planTier']): string {
    switch (tier) {
      case 'family_annual':
        return 'Family Pro Annual ($99/yr)';
      case 'family_monthly':
        return 'Family Pro Monthly ($12.99/mo)';
      case 'lifetime_admin':
        return 'Owner / Admin Full Access';
      default:
        return '7-Day Free Trial';
    }
  }

  gradeLabel(level: number): string {
    return formatGradeLabel(level);
  }
}
