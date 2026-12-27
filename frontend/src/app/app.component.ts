import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, computed, effect, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { formatGradeLabel } from './core/models/tutor.models';
import { AuthService } from './core/services/auth.service';
import { ChallengesService } from './core/services/challenges.service';
import { DashboardService } from './core/services/dashboard.service';
import { HomeworkUploadService } from './core/services/homework-upload.service';
import { PlatformConfigService } from './core/services/platform-config.service';
import { PwaService } from './core/services/pwa.service';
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
export class AppComponent implements OnInit, OnDestroy {
  readonly authService = inject(AuthService);
  readonly dashboardService = inject(DashboardService);
  readonly voiceService = inject(VoiceService);
  readonly platformConfig = inject(PlatformConfigService);
  readonly pwaService = inject(PwaService);
  private readonly router = inject(Router);
  private readonly challengesService = inject(ChallengesService);
  private readonly homeworkService = inject(HomeworkUploadService);
  private readonly teacherExplainer = inject(TeacherExplainerService);

  readonly isAuthenticated = this.authService.isAuthenticated;
  readonly parent = this.authService.parent;
  readonly activeStudent = this.dashboardService.activeStudent;
  readonly apiOfflineNotice = this.dashboardService.apiOfflineNotice;
  readonly soundMuted = this.voiceService.soundMuted;
  readonly currentUrl = signal<string>(this.router.url || '/');

  readonly isStaff = computed<boolean>(() => {
    const role = this.authService.parent()?.role;
    return role === 'owner' || role === 'admin';
  });

  readonly isTeacher = computed<boolean>(() => this.authService.parent()?.role === 'teacher');

  readonly profileSwitchLocked = computed<boolean>(() => {
    const p = this.parent();
    if (!p || this.dashboardService.students().length <= 1) return false;
    if (p.profileSwitchPinRequired !== undefined) return Boolean(p.profileSwitchPinRequired);
    return p.role !== 'teacher';
  });

  readonly hasChildProfile = computed<boolean>(
    () => this.dashboardService.students().length > 0 && this.activeStudent().id > 0
  );

  readonly isSubscribeGateRoute = computed<boolean>(() =>
    this.currentUrl().startsWith('/subscribe') || this.platformConfig.requiresCheckout()
  );

  readonly isParentOrAdminRoute = computed<boolean>(() => {
    const url = this.currentUrl();
    return (
      url.startsWith('/parents') ||
      url.startsWith('/admin') ||
      url.startsWith('/profiles') ||
      url.startsWith('/subscribe')
    );
  });

  readonly showLearnerHud = computed<boolean>(
    () => this.hasChildProfile() && !this.isParentOrAdminRoute()
  );

  readonly parentRoleLabel = computed<string>(() => {
    const role = this.parent()?.role;
    if (role === 'owner') return 'Owner';
    if (role === 'admin') return 'Admin';
    if (role === 'teacher') return 'Teacher';
    return 'Parent';
  });

  private lastStudentKey = '';
  private lastChallengeSyncKey = '';
  private lastBillingParentId = 0;

  private readonly onWindowFocus = (): void => {
    this.platformConfig.ensureConfigLoaded().subscribe();
    if (this.isAuthenticated() && !this.isStaff()) {
      this.platformConfig.ensureBillingStatus().subscribe((status) => {
        if (
          status?.requiresCheckout &&
          !this.currentUrl().startsWith('/subscribe') &&
          !this.currentUrl().startsWith('/legal') &&
          !this.currentUrl().startsWith('/about')
        ) {
          void this.router.navigate(['/subscribe']);
        }
      });
    }
  };

  constructor() {
    effect(() => {
      const authed = this.isAuthenticated();
      const parentId = this.authService.parent()?.id || 0;
      const student = this.activeStudent();

      if (authed && parentId > 0 && parentId !== this.lastBillingParentId) {
        this.lastBillingParentId = parentId;
        this.platformConfig.loadBillingStatus().subscribe();
      }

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
          if (this.platformConfig.isModuleEnabled('rewards') || this.isStaff()) {
            this.challengesService.loadChallenges(student.id).subscribe();
          }
        }
      } else if (!authed) {
        this.lastStudentKey = '';
        this.lastChallengeSyncKey = '';
        this.lastBillingParentId = 0;
        this.platformConfig.clearBillingStatus();
        this.homeworkService.setActiveSession(null);
        this.teacherExplainer.close();
        this.voiceService.stop();
        this.challengesService.clear();
      }
    });
  }

  ngOnInit(): void {
    this.router.events
      .pipe(filter((ev): ev is NavigationEnd => ev instanceof NavigationEnd))
      .subscribe((ev) => this.currentUrl.set(ev.urlAfterRedirects || ev.url));

    window.addEventListener('focus', this.onWindowFocus);

    this.platformConfig.loadConfig().subscribe();
    if (this.authService.isAuthenticated()) {
      this.authService.refreshMe().subscribe();
    }
  }

  ngOnDestroy(): void {
    window.removeEventListener('focus', this.onWindowFocus);
  }

  showNavModule(moduleKey: string): boolean {
    if (this.isStaff()) {
      return true;
    }
    if (moduleKey === 'islamic_studies' && !this.parent()?.islamicStudiesEnabled) {
      return false;
    }
    if (moduleKey === 'coding' && !this.parent()?.codingEnabled) {
      return false;
    }
    return this.platformConfig.isModuleEnabled(moduleKey);
  }

  showProTag(moduleKey: string): boolean {
    if (this.isStaff()) return false;
    return (
      this.platformConfig.enforcePaywall() &&
      this.platformConfig.isModulePaid(moduleKey) &&
      this.platformConfig.billingStatus()?.isEntitled === false
    );
  }

  gradeLabel(level: number): string {
    return formatGradeLabel(level);
  }
}
