import { CommonModule } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { BadgeSummary, ShopItem } from '../../core/models/tutor.models';
import { CelebrationService } from '../../core/services/celebration.service';
import { DashboardService } from '../../core/services/dashboard.service';
import { RewardsService } from '../../core/services/rewards.service';
import { OwlMascotComponent } from '../../shared/owl-mascot/owl-mascot.component';
import { PrizeTrackerBannerComponent } from '../../shared/prize-tracker-banner/prize-tracker-banner.component';

@Component({
  selector: 'app-rewards-hub',
  standalone: true,
  imports: [CommonModule, OwlMascotComponent, PrizeTrackerBannerComponent],
  templateUrl: './rewards-hub.component.html',
  styleUrl: './rewards-hub.component.css',
})
export class RewardsHubComponent {
  private readonly rewardsService = inject(RewardsService);
  private readonly dashboardService = inject(DashboardService);
  private readonly celebrationService = inject(CelebrationService);

  readonly activeStudent = this.dashboardService.activeStudent;

  readonly shopItems = signal<ShopItem[]>([]);
  readonly badges = signal<BadgeSummary[]>([]);
  readonly isLoading = signal<boolean>(false);
  readonly busyItemKey = signal<string | null>(null);
  readonly statusMessage = signal<string | null>(null);
  readonly errorMessage = signal<string | null>(null);

  readonly owlOutfits = computed(() =>
    this.shopItems().filter((i) => i.category === 'owl_accessory')
  );
  readonly bonusAvatars = computed(() =>
    this.shopItems().filter((i) => i.category === 'avatar')
  );
  readonly earnedBadgeCount = computed(
    () => this.badges().filter((b) => b.earned).length
  );

  private lastLoadedStudentId = 0;
  private rewardsLoadSeq = 0;

  constructor() {
    effect(() => {
      const student = this.activeStudent();
      if (!student || student.id <= 0) return;
      if (student.id === this.lastLoadedStudentId) return;
      this.lastLoadedStudentId = student.id;
      this.loadRewards(student.id);
    });
  }

  loadRewards(studentId: number): void {
    const seq = ++this.rewardsLoadSeq;
    this.isLoading.set(true);
    this.errorMessage.set(null);
    this.rewardsService.getRewards(studentId).subscribe({
      next: (res) => {
        if (seq !== this.rewardsLoadSeq) return;
        this.isLoading.set(false);
        this.shopItems.set(res.shopItems || []);
        this.badges.set(res.badges || []);
      },
      error: (err) => {
        if (seq !== this.rewardsLoadSeq) return;
        this.isLoading.set(false);
        this.errorMessage.set(err?.error?.error || 'Could not load Star Shop right now.');
      },
    });
  }

  unlockOrEquip(item: ShopItem): void {
    const studentId = this.activeStudent().id;
    if (!studentId || this.busyItemKey()) return;

    this.busyItemKey.set(item.itemKey);
    this.errorMessage.set(null);
    this.statusMessage.set(null);

    const request$ = item.unlocked
      ? this.rewardsService.equipItem(studentId, item.itemKey)
      : this.rewardsService.unlockItem(studentId, item.itemKey);

    request$.subscribe({
      next: (res) => {
        this.busyItemKey.set(null);
        this.shopItems.set(res.shopItems || []);
        this.badges.set(res.badges || []);
        this.statusMessage.set(
          item.unlocked
            ? `Equipped ${item.name}! Looking awesome!`
            : `🎉 Unlocked & equipped ${item.name}!`
        );
        if (!item.unlocked) {
          this.celebrationService.celebrateBigWin({
            title: `New Reward Unlocked!`,
            subtitle: `You unlocked ${item.name}!`,
            spokenPhrase: `Hoo-hoo! Great job earning your ${item.name}!`,
            emoji: item.emoji,
          });
        }
      },
      error: (err) => {
        this.busyItemKey.set(null);
        this.errorMessage.set(err?.error?.error || 'Could not update this reward item.');
      },
    });
  }

  canAfford(item: ShopItem): boolean {
    const balance = this.activeStudent().starsBalance ?? this.activeStudent().starsTotal;
    return item.unlocked || balance >= item.costStars;
  }
}
