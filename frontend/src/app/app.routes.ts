import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards/auth.guard';
import { AuthPageComponent } from './features/auth-page/auth-page.component';
import { HomeworkSnapperComponent } from './features/homework-snapper/homework-snapper.component';
import { ParentDashboardComponent } from './features/parent-dashboard/parent-dashboard.component';
import { ProfilePickerComponent } from './features/profile-picker/profile-picker.component';
import { ReadingCoachComponent } from './features/reading-coach/reading-coach.component';
import { TutorSessionComponent } from './features/tutor-session/tutor-session.component';

export const routes: Routes = [
  { path: '', redirectTo: 'math', pathMatch: 'full' },
  {
    path: 'auth',
    component: AuthPageComponent,
    canActivate: [guestGuard],
    title: 'Parent Sign In — Professor Owl',
  },
  {
    path: 'profiles',
    component: ProfilePickerComponent,
    canActivate: [authGuard],
    title: 'Who’s Learning Today? — Professor Owl',
  },
  {
    path: 'math',
    component: HomeworkSnapperComponent,
    canActivate: [authGuard],
    title: 'Math Helper — Professor Owl',
  },
  {
    path: 'math/session',
    component: TutorSessionComponent,
    canActivate: [authGuard],
    title: 'Tutor Session — Professor Owl',
  },
  {
    path: 'reading',
    component: ReadingCoachComponent,
    canActivate: [authGuard],
    title: 'Reading Coach — Professor Owl',
  },
  {
    path: 'parents',
    component: ParentDashboardComponent,
    canActivate: [authGuard],
    title: 'Parent Dashboard — Professor Owl',
  },
  { path: '**', redirectTo: 'math' },
];
