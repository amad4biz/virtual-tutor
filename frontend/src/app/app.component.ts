import { CommonModule } from '@angular/common';
import { Component, OnInit, effect, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { formatGradeLabel } from './core/models/tutor.models';
import { AuthService } from './core/services/auth.service';
import { ChallengesService } from './core/services/challenges.service';
import { DashboardService } from './core/services/dashboard.service';
import { HomeworkUploadService } from './core/services/homework-upload.service';
import { TeacherExplainerService } from './core/services/teacher-explainer.service';
import { VoiceService } from './core/services/voice.service';
import { CelebrationOverlayComponent } from './shared/celebration-overlay/celebration-overlay.component';
import { OwlMascotComponent } from './shared/owl-mascot/owl-mascot.component';
import { TeacherMiniLessonComponent } from './shared/teacher-mini-lesson/teacher-mini-lesson.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    OwlMascotComponent,
    CelebrationOverlayComponent,
    TeacherMiniLessonComponent,
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
})
export class AppComponent implements OnInit {
  readonly authService = inject(AuthService);
  readonly dashboardService = inject(DashboardService);
  readonly voiceService = inject(VoiceService);
  private readonly challengesService = inject(ChallengesService);
  private readonly homeworkService = inject(HomeworkUploadService);
  private readonly teacherExplainer = inject(TeacherExplainerService);

  readonly isAuthenticated = this.authService.isAuthenticated;
  readonly activeStudent = this.dashboardService.activeStudent;
  readonly apiOfflineNotice = this.dashboardService.apiOfflineNotice;
  readonly soundMuted = this.voiceService.soundMuted;

  private lastStudentKey = '';
  private lastChallengeSyncKey = '';

  constructor() {
    effect(() => {
      const authed = this.isAuthenticated();
      const student = this.activeStudent();
      if (authed && student?.id > 0) {
        const nextKey = `${student.id}:${student.gradeLevel}`;
        this.homeworkService.clearIfNotForStudent(student.id, student.gradeLevel);
        if (this.lastStudentKey && this.lastStudentKey !== nextKey) {
          this.voiceService.stop();
          this.teacherExplainer.close();
        }
        this.lastStudentKey = nextKey;

        // Re-sync live challenge progress only when active child, stars, or streak change
        const challengeKey = `${student.id}:${student.starsTotal}:${student.currentStreakDays}`;
        if (challengeKey !== this.lastChallengeSyncKey) {
          this.lastChallengeSyncKey = challengeKey;
          this.challengesService.loadChallenges(student.id).subscribe();
        }
      } else if (!authed) {
        this.lastStudentKey = '';
        this.lastChallengeSyncKey = '';
        this.homeworkService.setActiveSession(null);
        this.teacherExplainer.close();
        this.voiceService.stop();
        this.challengesService.clear();
      }
    });
  }

  ngOnInit(): void {
    if (this.authService.isAuthenticated()) {
      this.authService.refreshMe().subscribe();
    }
  }

  gradeLabel(level: number): string {
    return formatGradeLabel(level);
  }
}
