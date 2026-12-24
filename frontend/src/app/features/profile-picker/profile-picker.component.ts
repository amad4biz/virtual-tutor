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

  chooseChild(child: StudentProfile): void {
    const previousId = this.dashboardService.activeStudentId();
    this.dashboardService.selectStudent(child.id);
    if (previousId !== child.id) {
      // Clear any previous sibling's in-progress homework session
      this.homeworkService.setActiveSession(null);
    }
    this.router.navigate(['/math']);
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
    this.authService.logout(true);
  }

  gradeLabel(level: number): string {
    return formatGradeLabel(level);
  }
}
