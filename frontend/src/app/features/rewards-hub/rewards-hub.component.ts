import { CommonModule } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import {
  BadgeSummary,
  ShopCategory,
  ShopItem,
  ShopRarity,
} from '../../core/models/tutor.models';
import { CelebrationService } from '../../core/services/celebration.service';
import { DashboardService } from '../../core/services/dashboard.service';
import { RewardsService } from '../../core/services/rewards.service';
import { OwlMascotComponent } from '../../shared/owl-mascot/owl-mascot.component';
import { PrizeTrackerBannerComponent } from '../../shared/prize-tracker-banner/prize-tracker-banner.component';

export type ShopFilterTab = 'all' | ShopCategory | 'collection';
export type RarityFilter = 'all' | ShopRarity | 'affordable';

interface CategoryTabMeta {
  key: ShopFilterTab;
  label: string;
  emoji: string;
}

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

  readonly activeCategoryTab = signal<ShopFilterTab>('all');
  readonly activeRarityFilter = signal<RarityFilter>('all');
  readonly playingItemKey = signal<string | null>(null);
  readonly stageActionBanner = signal<string | null>(null);

  readonly categoryTabs: CategoryTabMeta[] = [
    { key: 'all', label: 'All Rewards', emoji: '🌟' },
    { key: 'vehicle', label: 'Cars & Rides', emoji: '🏎️' },
    { key: 'toy', label: 'Toys & Gadgets', emoji: '🤖' },
    { key: 'pet', label: 'Sidekick Pets', emoji: '🐾' },
    { key: 'owl_accessory', label: 'Owl Outfits', emoji: '🦉' },
    { key: 'avatar', label: 'Avatars', emoji: '🎭' },
    { key: 'theme', label: 'Garage Themes', emoji: '🏰' },
    { key: 'collection', label: 'My Collection', emoji: '🎒' },
  ];

  readonly unlockedCount = computed(
    () => this.shopItems().filter((i) => i.unlocked).length
  );
  readonly earnedBadgeCount = computed(
    () => this.badges().filter((b) => b.earned).length
  );

  readonly equippedVehicleItem = computed(
    () => this.shopItems().find((i) => i.category === 'vehicle' && i.equipped) || null
  );
  readonly equippedToyItem = computed(
    () => this.shopItems().find((i) => i.category === 'toy' && i.equipped) || null
  );
  readonly equippedPetItem = computed(
    () => this.shopItems().find((i) => i.category === 'pet' && i.equipped) || null
  );
  readonly equippedThemeKey = computed(
    () =>
      this.shopItems().find((i) => i.category === 'theme' && i.equipped)?.itemKey ||
      this.activeStudent().equippedTheme ||
      'theme_study_loft'
  );
  readonly equippedThemeName = computed(
    () =>
      this.shopItems().find((i) => i.category === 'theme' && i.equipped)?.name ||
      'Sunny Study Loft'
  );

  readonly filteredShopItems = computed(() => {
    const tab = this.activeCategoryTab();
    const rarity = this.activeRarityFilter();
    const items = this.shopItems();

    return items.filter((item) => {
      if (tab === 'collection' && !item.unlocked) return false;
      if (tab !== 'all' && tab !== 'collection' && item.category !== tab) return false;

      if (rarity === 'affordable') {
        return !item.unlocked && this.canAfford(item);
      }
      if (rarity !== 'all' && (item.rarity || 'starter') !== rarity) {
        return false;
      }
      return true;
    });
  });

  private lastLoadedStudentId = 0;
  private rewardsLoadSeq = 0;
  private playAnimTimer: ReturnType<typeof setTimeout> | null = null;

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

  selectCategoryTab(tab: ShopFilterTab): void {
    this.activeCategoryTab.set(tab);
  }

  selectRarityFilter(filter: RarityFilter): void {
    this.activeRarityFilter.set(filter);
  }

  tabCount(tab: ShopFilterTab): number {
    const all = this.shopItems();
    if (tab === 'all') return all.length;
    if (tab === 'collection') return all.filter((i) => i.unlocked).length;
    return all.filter((i) => i.category === tab).length;
  }

  rarityLabel(rarity?: ShopRarity): string {
    switch (rarity) {
      case 'legendary':
        return '💎 Legendary';
      case 'epic':
        return '🟣 Epic';
      case 'cool':
        return '🔵 Cool';
      default:
        return '🟢 Starter';
    }
  }

  categoryBadgeLabel(category: ShopCategory): string {
    switch (category) {
      case 'vehicle':
        return '🏎️ Ride';
      case 'toy':
        return '🤖 Toy';
      case 'pet':
        return '🐾 Pet';
      case 'owl_accessory':
        return '🦉 Owl Outfit';
      case 'avatar':
        return '🎭 Avatar';
      case 'theme':
        return '🏰 Theme';
    }
  }

  equippedButtonLabel(item: ShopItem): string {
    switch (item.category) {
      case 'vehicle':
        return '✅ Parked in Showroom';
      case 'toy':
        return '✅ On Toy Stage';
      case 'pet':
        return '✅ Active Sidekick';
      case 'owl_accessory':
        return '✅ Wearing Now';
      case 'avatar':
        return '✅ Active Avatar';
      case 'theme':
        return '✅ Active Backdrop';
    }
  }

  equipCtaLabel(item: ShopItem): string {
    switch (item.category) {
      case 'vehicle':
        return '🏎️ Park on Stage';
      case 'toy':
        return '🤖 Show on Stage';
      case 'pet':
        return '🐾 Bring Sidekick';
      case 'owl_accessory':
        return '✨ Wear Outfit';
      case 'avatar':
        return '✨ Use Avatar';
      case 'theme':
        return '🎨 Apply Backdrop';
    }
  }

  isInteractivePlayItem(item: ShopItem): boolean {
    return item.category === 'vehicle' || item.category === 'toy' || item.category === 'pet';
  }

  playWithItem(item: ShopItem | null, fallbackTab?: ShopFilterTab): void {
    if (!item) {
      if (fallbackTab) {
        this.activeCategoryTab.set(fallbackTab);
      }
      return;
    }

    this.celebrationService.playShopToySound(item.sfxType || 'sparkle');
    this.playingItemKey.set(item.itemKey);

    const funLines: Record<string, string> = {
      vehicle: `${item.emoji} VROOOOM! ${this.activeStudent().name} took the ${item.name} for a spin!`,
      toy: `${item.emoji} Awesome! Playing with ${item.name}!`,
      pet: `${item.emoji} ${item.name} did a happy bounce for ${this.activeStudent().name}!`,
    };
    this.stageActionBanner.set(funLines[item.category] || `${item.emoji} ${item.name} activated!`);

    if (this.playAnimTimer) {
      clearTimeout(this.playAnimTimer);
    }
    this.playAnimTimer = setTimeout(() => {
      if (this.playingItemKey() === item.itemKey) {
        this.playingItemKey.set(null);
      }
    }, 1150);
  }

  playAllShowroom(): void {
    const first =
      this.equippedVehicleItem() || this.equippedToyItem() || this.equippedPetItem();
    if (first) {
      this.playWithItem(first);
    } else {
      this.celebrationService.playFanfareChime();
      this.stageActionBanner.set('🦉 Hoo-hoo! Unlock a Car, Toy, or Pet below to test-drive on stage!');
    }
  }

  unlockOrEquip(item: ShopItem): void {
    const studentId = this.activeStudent().id;
    if (!studentId || this.busyItemKey()) return;

    const wasUnlocked = item.unlocked;
    this.busyItemKey.set(item.itemKey);
    this.errorMessage.set(null);
    this.statusMessage.set(null);

    const request$ = wasUnlocked
      ? this.rewardsService.equipItem(studentId, item.itemKey)
      : this.rewardsService.unlockItem(studentId, item.itemKey);

    request$.subscribe({
      next: (res) => {
        this.busyItemKey.set(null);
        this.shopItems.set(res.shopItems || []);
        this.badges.set(res.badges || []);

        const newTrophies = res.newlyUnlockedBadges || [];
        const trophyNote =
          newTrophies.length > 0
            ? ` Plus new Trophy earned: ${newTrophies.map((b) => `${b.iconEmoji} ${b.title}`).join(', ')}!`
            : '';

        this.statusMessage.set(
          wasUnlocked
            ? `Equipped ${item.name} in your Showroom!`
            : `🎉 Unlocked & showcased ${item.name}!${trophyNote}`
        );

        if (!wasUnlocked) {
          this.celebrationService.celebrateBigWin({
            title: `New Reward Unlocked!`,
            subtitle: `You got ${item.name}!${trophyNote}`,
            spokenPhrase: `Hoo-hoo! Awesome job unlocking your ${item.name}!`,
            emoji: item.emoji,
          });
          if (this.isInteractivePlayItem(item)) {
            setTimeout(() => this.playWithItem(item), 300);
          }
        } else if (this.isInteractivePlayItem(item)) {
          this.playWithItem(item);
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

  starsNeeded(item: ShopItem): number {
    const balance = this.activeStudent().starsBalance ?? this.activeStudent().starsTotal;
    return Math.max(0, item.costStars - balance);
  }
}
