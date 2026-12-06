import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  { path: '', redirectTo: 'math', pathMatch: 'full' },
  {
    path: 'auth',
    loadComponent: () =>
      import('./features/auth-page/auth-page.component').then((m) => m.AuthPageComponent),
    canActivate: [guestGuard],
    title: 'Parent Sign In — Professor Owl',
  },
  {
    path: 'profiles',
    loadComponent: () =>
      import('./features/profile-picker/profile-picker.component').then(
        (m) => m.ProfilePickerComponent
      ),
    canActivate: [authGuard],
    title: 'Who’s Learning Today? — Professor Owl',
  },
  {
    path: 'math',
    loadComponent: () =>
      import('./features/homework-snapper/homework-snapper.component').then(
        (m) => m.HomeworkSnapperComponent
      ),
    canActivate: [authGuard],
    title: 'Math Helper — Professor Owl',
  },
  {
    path: 'math/session',
    loadComponent: () =>
      import('./features/tutor-session/tutor-session.component').then(
        (m) => m.TutorSessionComponent
      ),
    canActivate: [authGuard],
    title: 'Tutor Session — Professor Owl',
  },
  {
    path: 'reading',
    loadComponent: () =>
      import('./features/reading-coach/reading-coach.component').then(
        (m) => m.ReadingCoachComponent
      ),
    canActivate: [authGuard],
    title: 'Reading Coach — Professor Owl',
  },
  {
    path: 'quests',
    loadComponent: () =>
      import('./features/daily-quests/daily-quests.component').then((m) => m.DailyQuestsComponent),
    canActivate: [authGuard],
    title: 'Daily Quests — Professor Owl',
  },
  {
    path: 'finance',
    loadComponent: () =>
      import('./features/finance-hub/finance-hub.component').then((m) => m.FinanceHubComponent),
    canActivate: [authGuard],
    title: 'Money Smarts — Professor Owl',
  },
  {
    path: 'rewards',
    loadComponent: () =>
      import('./features/rewards-hub/rewards-hub.component').then((m) => m.RewardsHubComponent),
    canActivate: [authGuard],
    title: 'Star Shop & Badges — Professor Owl',
  },
  {
    path: 'parents',
    loadComponent: () =>
      import('./features/parent-dashboard/parent-dashboard.component').then(
        (m) => m.ParentDashboardComponent
      ),
    canActivate: [authGuard],
    title: 'Parent Dashboard — Professor Owl',
  },
  { path: '**', redirectTo: 'math' },
];
