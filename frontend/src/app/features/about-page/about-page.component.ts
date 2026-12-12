import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { PlatformConfigService } from '../../core/services/platform-config.service';
import { OwlMascotComponent } from '../../shared/owl-mascot/owl-mascot.component';

@Component({
  selector: 'app-about-page',
  standalone: true,
  imports: [CommonModule, RouterLink, OwlMascotComponent],
  templateUrl: './about-page.component.html',
  styleUrl: './about-page.component.css',
})
export class AboutPageComponent {
  private readonly authService = inject(AuthService);
  private readonly platformConfig = inject(PlatformConfigService);

  readonly isAuthenticated = this.authService.isAuthenticated;
  readonly paymentsEnabled = this.platformConfig.paymentsEnabled;
  readonly trialDays = this.platformConfig.trialDays;

  readonly pillars = [
    {
      emoji: '📖',
      title: 'Helping Kids Read Out Loud with Confidence',
      body: 'Reading fluently takes daily out-loud practice and gentle encouragement. I built the Read-Aloud Coach so my kids can read stories or real book pages, hear natural voice guidance, and work through tricky phonics rules one step at a time.',
    },
    {
      emoji: '🧮',
      title: 'Practice That Teaches — Never Spoils the Answer',
      body: 'When kids get stuck on math homework, simply giving away the answer doesn’t help them grow. Tutor Balal walks them through visual slides, Socratic hints, and Twin Problems so they build real problem-solving confidence on their own.',
    },
    {
      emoji: '⚡',
      title: 'Calm, Consistent 10-Minute Daily Habits',
      body: 'Between school, homework, and busy evenings, short focused practice works best. Daily fluency quests, adaptive spelling lists from school, and kid-friendly money lessons make practice something kids look forward to.',
    },
    {
      emoji: '🛡️',
      title: 'Built First for My Own Two Kids',
      body: 'Because my own two elementary students use Tutor Balal every week, safety comes first: zero ads, zero chat rooms, zero tracking, parent-locked grade levels, and full parent controls behind a 4-digit PIN.',
    },
  ];
}
