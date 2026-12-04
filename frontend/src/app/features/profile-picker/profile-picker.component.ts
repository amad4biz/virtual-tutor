import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { StudentProfile, formatGradeLabel } from '../../core/models/tutor.models';
import { AuthService } from '../../core/services/auth.service';
import { DashboardService } from '../../core/services/dashboard.service';
import { HomeworkUploadService } from '../../core/services/homework-upload.service';

@Component({
  selector: 'app-profile-picker',
  standalone: true,
  imports: [CommonModule, RouterLink],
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

  ngOnInit(): void {
    if (this.students().length === 0) {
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

  signOut(): void {
    this.authService.logout(true);
  }

  gradeLabel(level: number): string {
    return formatGradeLabel(level);
  }
}
