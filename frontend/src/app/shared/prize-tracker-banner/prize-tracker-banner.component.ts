import { CommonModule } from '@angular/common';
import { Component, inject, input, signal } from '@angular/core';
import { ChallengePrizeOption, FamilyChallenge } from '../../core/models/tutor.models';
import { CelebrationService } from '../../core/services/celebration.service';
import { ChallengesService } from '../../core/services/challenges.service';
import { DashboardService } from '../../core/services/dashboard.service';

@Component({
  selector: 'app-prize-tracker-banner',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './prize-tracker-banner.component.html',
  styleUrl: './prize-tracker-banner.component.css',
})
export class PrizeTrackerBannerComponent {
  readonly compact = input<boolean>(false);

  readonly challengesService = inject(ChallengesService);
  private readonly dashboardService = inject(DashboardService);
  private readonly celebrationService = inject(CelebrationService);

  readonly activeStudent = this.dashboardService.activeStudent;
  readonly challenge = this.challengesService.primaryKidChallenge;

  readonly changingPrize = signal<boolean>(false);
  readonly busy = signal<boolean>(false);

  pickPrize(ch: FamilyChallenge, option: ChallengePrizeOption): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.challengesService.selectPrize(ch.id, option).subscribe({
      next: () => {
        this.busy.set(false);
        this.changingPrize.set(false);
        this.celebrationService.celebrateQuickWin(
          `Goal set: ${option.emoji} ${option.label}!`,
          `Awesome choice! Let us work toward ${option.label}!`
        );
      },
      error: () => {
        this.busy.set(false);
      },
    });
  }

  claimPrize(ch: FamilyChallenge): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.challengesService.claimPrize(ch.id).subscribe({
      next: (updated) => {
        this.busy.set(false);
        const name = this.activeStudent().name;
        const prize = updated.selectedPrizeLabel || 'your special prize';
        this.celebrationService.celebrateBigWin({
          title: `You Won ${updated.selectedPrizeEmoji || '🎁'} ${prize}!`,
          subtitle: `Show a parent so you can celebrate together!`,
          spokenPhrase: `Hoo-hoo! Great job, ${name}! You completed your challenge and won ${prize}!`,
          emoji: updated.selectedPrizeEmoji || '🏆',
        });
      },
      error: () => {
        this.busy.set(false);
      },
    });
  }
}
