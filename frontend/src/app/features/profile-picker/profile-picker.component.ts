import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { StudentProfile, formatGradeLabel } from '../../core/models/tutor.models';
import { AuthService } from '../../core/services/auth.service';
import { DashboardService } from '../../core/services/dashboard.service';
import { HomeworkUploadService } from '../../core/services/homework-upload.service';

@Component({
  selector: 'app-profile-picker',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './profile-picker.component.html',
  styleUrl: './profile-picker.component.css',
})
export class ProfilePickerComponent implements OnInit {
  private readonly router = inject(Router);
  readonly authService = inject(AuthService);
  readonly dashboardService = inject(DashboardService);
  private readonly homeworkService = inject(HomeworkUploadService);

  readonly parent = this.authService.parent;
  readonly students = this.dashboardService.students;
  readonly activeStudent = this.dashboardService.activeStudent;
  readonly loadingStudents = this.dashboardService.loadingStudents;

  readonly isStaff = computed<boolean>(() => {
    const role = this.parent()?.role;
    return role === 'owner' || role === 'admin';
  });

  readonly isTeacher = computed<boolean>(() => this.parent()?.role === 'teacher');

  readonly profileSwitchPinRequired = computed<boolean>(() => {
    const p = this.parent();
    if (!p) return true;
    if (p.profileSwitchPinRequired !== undefined) return Boolean(p.profileSwitchPinRequired);
    return p.role !== 'teacher';
  });

  readonly isParentPinUnlocked = this.authService.parentPinUnlocked;

  // Parent PIN modal state for switching to a sibling or signing out
  readonly pendingAction = signal<
    { type: 'switch'; child: StudentProfile } | { type: 'signout' } | null
  >(null);
  readonly pinDigits = signal<string>('');
  readonly pinError = signal<string | null>(null);
  readonly isVerifyingPin = signal<boolean>(false);
  readonly pinPadNumbers = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  readonly searchQuery = signal<string>('');
  readonly filteredStudents = computed<StudentProfile[]>(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const list = this.students();
    if (!q) return list;
    return list.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.classroomGroup && s.classroomGroup.toLowerCase().includes(q)) ||
        formatGradeLabel(s.gradeLevel).toLowerCase().includes(q)
    );
  });

  // First-child onboarding form (when family has 0 children yet)
  readonly childName = signal<string>('');
  readonly childGrade = signal<number>(3);
  readonly childEmoji = signal<string>('🦉');
  readonly childColor = signal<string>('#2563EB');
  readonly isCreating = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);

  readonly grades = [
    { value: 0, label: 'Kindergarten (K)' },
    { value: 1, label: 'Grade 1' },
    { value: 2, label: 'Grade 2' },
    { value: 3, label: 'Grade 3' },
    { value: 4, label: 'Grade 4' },
    { value: 5, label: 'Grade 5' },
    { value: 6, label: 'Grade 6' },
  ];
  readonly avatarChoices = ['🦉', '🦊', '🐼', '🦁', '🐸', '🦄', '🚀', '🌟'];
  readonly colorChoices = ['#2563EB', '#0D9488', '#D97706', '#E11D48', '#7C3AED', '#059669'];

  ngOnInit(): void {
    if (!this.dashboardService.studentsLoaded()) {
      this.dashboardService.loadStudents().subscribe();
    }
  }

  isChildLocked(child: StudentProfile): boolean {
    if (!this.profileSwitchPinRequired()) return false;
    if (this.isParentPinUnlocked()) return false;
    if (this.students().length <= 1) return false;
    return child.id !== this.activeStudent().id;
  }

  chooseChild(child: StudentProfile): void {
    if (this.isChildLocked(child)) {
      this.pendingAction.set({ type: 'switch', child });
      this.pinDigits.set('');
      this.pinError.set(null);
      return;
    }
    this.completeSwitchToChild(child);
  }

  private completeSwitchToChild(child: StudentProfile): void {
    const previousId = this.dashboardService.activeStudentId();
    this.dashboardService.selectStudent(child.id);
    if (previousId !== child.id) {
      // Clear any previous sibling's in-progress homework session
      this.homeworkService.setActiveSession(null);
    }
    // Always re-lock Parent PIN when handing the device to a child's workspace
    if (this.profileSwitchPinRequired()) {
      this.authService.lockParentDashboard();
    }
    this.router.navigate(['/math']);
  }

  appendPinDigit(digit: string): void {
    if (this.isVerifyingPin() || this.pinDigits().length >= 4) return;
    const next = this.pinDigits() + digit;
    this.pinDigits.set(next);
    this.pinError.set(null);
    if (next.length === 4) {
      this.submitPinVerification(next);
    }
  }

  backspacePin(): void {
    if (this.isVerifyingPin()) return;
    this.pinDigits.update((d) => d.slice(0, -1));
    this.pinError.set(null);
  }

  clearPin(): void {
    if (this.isVerifyingPin()) return;
    this.pinDigits.set('');
    this.pinError.set(null);
  }

  closePinModal(): void {
    if (this.isVerifyingPin()) return;
    this.pendingAction.set(null);
    this.pinDigits.set('');
    this.pinError.set(null);
  }

  private submitPinVerification(pinCode: string): void {
    const action = this.pendingAction();
    if (!action) return;
    this.isVerifyingPin.set(true);
    this.pinError.set(null);

    this.authService.verifyPinOneShot(pinCode).subscribe({
      next: (res) => {
        this.isVerifyingPin.set(false);
        if (!res.verified) {
          this.pinDigits.set('');
          this.pinError.set('Incorrect 4-digit PIN. Please try again.');
          return;
        }
        this.pendingAction.set(null);
        this.pinDigits.set('');
        if (action.type === 'switch') {
          this.completeSwitchToChild(action.child);
        } else {
          this.authService.logout(true);
        }
      },
      error: (err) => {
        this.isVerifyingPin.set(false);
        this.pinDigits.set('');
        this.pinError.set(
          err?.error?.error || 'Incorrect 4-digit PIN. Ask Mom or Dad to try again.'
        );
      },
    });
  }

  createFirstChild(): void {
    const trimmed = this.childName().trim();
    if (!trimmed) {
      this.errorMessage.set('Please enter your child’s first name.');
      return;
    }
    if (this.isCreating()) return;

    this.isCreating.set(true);
    this.errorMessage.set(null);

    this.dashboardService
      .createStudent({
        name: trimmed,
        gradeLevel: this.childGrade(),
        avatarEmoji: this.childEmoji(),
        avatarColor: this.childColor(),
      })
      .subscribe({
        next: (created) => {
          this.isCreating.set(false);
          this.childName.set('');
          this.chooseChild(created);
        },
        error: (err) => {
          this.isCreating.set(false);
          this.errorMessage.set(err?.error?.error || 'Could not create child profile right now.');
        },
      });
  }

  signOut(): void {
    if (
      this.profileSwitchPinRequired() &&
      !this.isParentPinUnlocked() &&
      this.students().length > 0
    ) {
      this.pendingAction.set({ type: 'signout' });
      this.pinDigits.set('');
      this.pinError.set(null);
      return;
    }
    this.authService.logout(true);
  }

  gradeLabel(level: number): string {
    return formatGradeLabel(level);
  }
}
