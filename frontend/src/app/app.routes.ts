import { Routes } from '@angular/router';
import {
  adminGuard,
  authGuard,
  featureRouteGuard,
  guestGuard,
  landingGuard,
  requireChildGuard,
  subscriptionGuard,
} from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () =>
      import('./features/landing-page/landing-page.component').then((m) => m.LandingPageComponent),
    canActivate: [landingGuard],
    title: 'Tutor Balal — K–6 Math & Reading Virtual Tutor',
  },
  {
    path: 'auth',
    loadComponent: () =>
      import('./features/auth-page/auth-page.component').then((m) => m.AuthPageComponent),
    canActivate: [guestGuard],
    title: 'Parent Sign In — Tutor Balal',
  },
  {
    path: 'admin/login',
    loadComponent: () =>
      import('./features/admin-login/admin-login.component').then((m) => m.AdminLoginComponent),
    title: 'Admin Sign In — Tutor Balal',
  },
  {
    path: 'subscribe',
    loadComponent: () =>
      import('./features/subscribe-gate/subscribe-gate.component').then(
        (m) => m.SubscribeGateComponent
      ),
    canActivate: [authGuard],
    title: 'Start Your Free Trial — Tutor Balal',
  },
  {
    path: 'profiles',
    loadComponent: () =>
      import('./features/profile-picker/profile-picker.component').then(
        (m) => m.ProfilePickerComponent
      ),
    canActivate: [authGuard, subscriptionGuard],
    title: 'Who’s Learning Today? — Tutor Balal',
  },
  {
    path: 'math',
    loadComponent: () =>
      import('./features/homework-snapper/homework-snapper.component').then(
        (m) => m.HomeworkSnapperComponent
      ),
    canActivate: [authGuard, subscriptionGuard, requireChildGuard, featureRouteGuard('math')],
    title: 'Math Helper — Tutor Balal',
  },
  {
    path: 'math/session',
    loadComponent: () =>
      import('./features/tutor-session/tutor-session.component').then(
        (m) => m.TutorSessionComponent
      ),
    canActivate: [authGuard, subscriptionGuard, requireChildGuard, featureRouteGuard('math')],
    title: 'Tutor Session — Tutor Balal',
  },
  {
    path: 'reading',
    loadComponent: () =>
      import('./features/reading-coach/reading-coach.component').then(
        (m) => m.ReadingCoachComponent
      ),
    canActivate: [authGuard, subscriptionGuard, requireChildGuard, featureRouteGuard('reading')],
    title: 'Reading Coach — Tutor Balal',
  },
  {
    path: 'quests',
    loadComponent: () =>
      import('./features/daily-quests/daily-quests.component').then((m) => m.DailyQuestsComponent),
    canActivate: [authGuard, subscriptionGuard, requireChildGuard, featureRouteGuard('quests')],
    title: 'Daily Quests — Tutor Balal',
  },
  {
    path: 'finance',
    loadComponent: () =>
      import('./features/finance-hub/finance-hub.component').then((m) => m.FinanceHubComponent),
    canActivate: [authGuard, subscriptionGuard, requireChildGuard, featureRouteGuard('finance')],
    title: 'Money Smarts — Tutor Balal',
  },
  {
    path: 'islam',
    loadComponent: () =>
      import('./features/islamic-hub/islamic-hub.component').then((m) => m.IslamicHubComponent),
    canActivate: [
      authGuard,
      subscriptionGuard,
      requireChildGuard,
      featureRouteGuard('islamic_studies'),
    ],
    title: 'Islamic Studies & Daily Hifz — Tutor Balal',
  },
  {
    path: 'coding',
    loadComponent: () =>
      import('./features/coding-hub/coding-hub.component').then((m) => m.CodingHubComponent),
    canActivate: [
      authGuard,
      subscriptionGuard,
      requireChildGuard,
      featureRouteGuard('coding'),
    ],
    title: 'Code Lab — Kids Logic & Coding — Tutor Balal',
  },
  {
    path: 'rewards',
    loadComponent: () =>
      import('./features/rewards-hub/rewards-hub.component').then((m) => m.RewardsHubComponent),
    canActivate: [authGuard, subscriptionGuard, requireChildGuard, featureRouteGuard('rewards')],
    title: 'Star Shop & Badges — Tutor Balal',
  },
  {
    path: 'locked/:moduleKey',
    loadComponent: () =>
      import('./features/feature-locked/feature-locked.component').then(
        (m) => m.FeatureLockedComponent
      ),
    canActivate: [authGuard, subscriptionGuard],
    title: 'Module Unavailable — Tutor Balal',
  },
  {
    path: 'parents',
    loadComponent: () =>
      import('./features/parent-dashboard/parent-dashboard.component').then(
        (m) => m.ParentDashboardComponent
      ),
    canActivate: [authGuard, subscriptionGuard],
    title: 'Parent & Teacher Dashboard — Tutor Balal',
  },
  {
    path: 'teacher',
    redirectTo: 'parents',
    pathMatch: 'full',
  },
  {
    path: 'admin',
    loadComponent: () =>
      import('./features/admin-console/admin-console.component').then(
        (m) => m.AdminConsoleComponent
      ),
    canActivate: [adminGuard],
    title: 'Owner & Admin Console — Tutor Balal',
  },
  {
    path: 'about',
    loadComponent: () =>
      import('./features/about-page/about-page.component').then((m) => m.AboutPageComponent),
    title: 'About Me — Why I Built Tutor Balal',
  },
  {
    path: 'legal/privacy',
    loadComponent: () =>
      import('./features/legal-page/legal-page.component').then((m) => m.LegalPageComponent),
    data: { doc: 'privacy' },
    title: 'Children’s Privacy Policy (COPPA) — Tutor Balal',
  },
  {
    path: 'legal/terms',
    loadComponent: () =>
      import('./features/legal-page/legal-page.component').then((m) => m.LegalPageComponent),
    data: { doc: 'terms' },
    title: 'Terms of Service — Tutor Balal',
  },
  { path: '**', redirectTo: '' },
];
