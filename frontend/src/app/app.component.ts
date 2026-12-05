import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { formatGradeLabel } from './core/models/tutor.models';
import { AuthService } from './core/services/auth.service';
import { DashboardService } from './core/services/dashboard.service';
import { OwlMascotComponent } from './shared/owl-mascot/owl-mascot.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive, OwlMascotComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
})
export class AppComponent implements OnInit {
  readonly authService = inject(AuthService);
  readonly dashboardService = inject(DashboardService);

  readonly isAuthenticated = this.authService.isAuthenticated;
  readonly activeStudent = this.dashboardService.activeStudent;
  readonly apiOfflineNotice = this.dashboardService.apiOfflineNotice;

  ngOnInit(): void {
    if (this.authService.isAuthenticated()) {
      this.authService.refreshMe().subscribe();
    }
  }

  gradeLabel(level: number): string {
    return formatGradeLabel(level);
  }
}
