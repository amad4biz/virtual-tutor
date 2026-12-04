import { CommonModule } from '@angular/common';
import { Component, OnInit, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ParentDashboardAnalytics,
  PhonicsGapItem,
  formatGradeLabel,
} from '../../core/models/tutor.models';
import { AuthService } from '../../core/services/auth.service';
import { DashboardService } from '../../core/services/dashboard.service';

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

  readonly parent = this.authService.parent;
  readonly isUnlocked = this.authService.parentPinUnlocked;
  readonly students = this.dashboardService.students;
  readonly activeStudent = this.dashboardService.activeStudent;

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

  // Add Child form state
  readonly showAddChildForm = signal<boolean>(false);
  readonly newChildName = signal<string>('');
  readonly newChildGrade = signal<number>(2);
  readonly newChildEmoji = signal<string>('🐻');
  readonly newChildColor = signal<string>('#0F766E');
  readonly isSavingChild = signal<boolean>(false);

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

  masteryBand(score: number): 'high' | 'mid' | 'low' {
    if (score >= 80) return 'high';
    if (score >= 55) return 'mid';
    return 'low';
  }

  gradeLabel(level: number): string {
    return formatGradeLabel(level);
  }
}
