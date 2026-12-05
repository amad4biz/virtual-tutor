import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { formatGradeLabel } from './core/models/tutor.models';
import { AuthService } from './core/services/auth.service';
import { DashboardService } from './core/services/dashboard.service';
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

  readonly isAuthenticated = this.authService.isAuthenticated;
  readonly activeStudent = this.dashboardService.activeStudent;
  readonly apiOfflineNotice = this.dashboardService.apiOfflineNotice;
  readonly soundMuted = this.voiceService.soundMuted;

  ngOnInit(): void {
    if (this.authService.isAuthenticated()) {
      this.authService.refreshMe().subscribe();
    }
  }

  gradeLabel(level: number): string {
    return formatGradeLabel(level);
  }
}
