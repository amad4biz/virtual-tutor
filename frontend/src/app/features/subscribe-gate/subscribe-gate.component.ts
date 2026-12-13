import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  BillingPlan,
  BillingStatusResponse,
  PromoCodeInfo,
} from '../../core/models/tutor.models';
import { AuthService } from '../../core/services/auth.service';
import { BillingService } from '../../core/services/billing.service';
import { PlatformConfigService } from '../../core/services/platform-config.service';

@Component({
  selector: 'app-subscribe-gate',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './subscribe-gate.component.html',
  styleUrl: './subscribe-gate.component.css',
})
export class SubscribeGateComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly billingService = inject(BillingService);
  private readonly platformConfig = inject(PlatformConfigService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly parent = this.authService.parent;
  readonly plans = signal<BillingPlan[]>([]);
  readonly status = signal<BillingStatusResponse | null>(null);
  readonly selectedInterval = signal<'annual' | 'monthly'>('annual');

  readonly promoInput = signal<string>('');
  readonly appliedPromo = signal<PromoCodeInfo | null>(null);
  readonly isValidatingPromo = signal<boolean>(false);
  readonly promoError = signal<string | null>(null);

  readonly isLoading = signal<boolean>(true);
  readonly isVerifyingReturn = signal<boolean>(false);
  readonly isStartingCheckout = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly noticeMessage = signal<string | null>(null);

  readonly trialDays = computed<number>(
    () => this.status()?.trialDays || this.platformConfig.trialDays() || 7
  );
  readonly eligibleForTrial = computed<boolean>(
    () => this.status()?.eligibleForTrial !== false
  );
  readonly isFreeVipPromo = computed<boolean>(() => Boolean(this.appliedPromo()?.isFreeForever));

  readonly ctaLabel = computed<string>(() => {
    if (this.isStartingCheckout()) {
      return 'Opening Secure Checkout...';
    }
    if (this.isFreeVipPromo()) {
      return '🎉 Activate Free VIP Access ($0 Forever)';
    }
    if (this.eligibleForTrial()) {
      const days = this.trialDays();
      return this.appliedPromo()
        ? `✨ Start ${days}-Day Free Trial with Discount ($0 Today)`
        : `🚀 Start ${days}-Day Free Trial ($0 Today)`;
    }
    return this.selectedInterval() === 'annual'
      ? '💳 Continue to Checkout ($99/year)'
      : '💳 Continue to Checkout ($12.99/month)';
  });

  ngOnInit(): void {
    const query = this.route.snapshot.queryParamMap;
    const billingResult = query.get('billing');
    const sessionId = query.get('session_id');
    const prefillPromo = query.get('promo');

    if (billingResult === 'success' && sessionId) {
      this.handleCheckoutReturn(sessionId);
      return;
    }

    if (billingResult === 'canceled') {
      this.noticeMessage.set(
        'Checkout was canceled — no charge was made. Pick a plan or apply an invite code below whenever you’re ready.'
      );
    }

    this.loadInitialData(prefillPromo || '');
  }

  private handleCheckoutReturn(sessionId: string): void {
    this.isVerifyingReturn.set(true);
    this.isLoading.set(false);
    this.errorMessage.set(null);

    this.billingService.verifyCheckoutSession(sessionId).subscribe({
      next: (updatedStatus) => {
        this.isVerifyingReturn.set(false);
        this.status.set(updatedStatus);
        this.platformConfig.setBillingStatus(updatedStatus);
        this.router.navigate(['/profiles'], { replaceUrl: true });
      },
      error: (err) => {
        this.isVerifyingReturn.set(false);
        this.errorMessage.set(
          err?.error?.error ||
            'We are still confirming your checkout with Stripe. Please click Refresh Status in a second.'
        );
        this.loadInitialData('');
      },
    });
  }

  private loadInitialData(prefillPromo: string): void {
    this.isLoading.set(true);
    this.billingService.getPlans().subscribe({
      next: (catalog) => this.plans.set(catalog.plans || []),
      error: () => {},
    });

    this.platformConfig.loadBillingStatus().subscribe({
      next: (st) => {
        this.isLoading.set(false);
        this.status.set(st);
        if (st && st.isEntitled && !st.requiresCheckout) {
          this.router.navigate(['/profiles'], { replaceUrl: true });
          return;
        }
        if (prefillPromo.trim()) {
          this.promoInput.set(prefillPromo.trim().toUpperCase());
          this.applyPromoCode();
        }
      },
      error: () => {
        this.isLoading.set(false);
      },
    });
  }

  selectInterval(interval: 'annual' | 'monthly'): void {
    this.selectedInterval.set(interval);
    this.errorMessage.set(null);
  }

  applyPromoCode(): void {
    const code = this.promoInput().trim().toUpperCase();
    this.promoError.set(null);
    this.errorMessage.set(null);
    if (!code) {
      this.promoError.set('Enter a discount or invite code first.');
      return;
    }

    this.isValidatingPromo.set(true);
    this.billingService.validatePromoCode(code).subscribe({
      next: (promo) => {
        this.isValidatingPromo.set(false);
        this.appliedPromo.set(promo);
        this.promoInput.set(promo.code);
      },
      error: (err) => {
        this.isValidatingPromo.set(false);
        this.appliedPromo.set(null);
        this.promoError.set(err?.error?.error || 'That discount code is invalid or expired.');
      },
    });
  }

  removePromoCode(): void {
    this.appliedPromo.set(null);
    this.promoInput.set('');
    this.promoError.set(null);
  }

  startCheckout(): void {
    this.errorMessage.set(null);
    this.noticeMessage.set(null);
    this.isStartingCheckout.set(true);

    const promoCode = this.appliedPromo()?.code || '';
    this.billingService.createCheckoutSession(this.selectedInterval(), promoCode).subscribe({
      next: (res) => {
        this.isStartingCheckout.set(false);
        if (res?.url) {
          window.location.href = res.url;
        } else {
          this.errorMessage.set('Stripe checkout URL was not returned. Please try again.');
        }
      },
      error: (err) => {
        this.isStartingCheckout.set(false);
        this.errorMessage.set(
          err?.error?.error || 'Could not start Stripe Checkout right now. Please try again.'
        );
      },
    });
  }

  refreshStatus(): void {
    this.errorMessage.set(null);
    this.platformConfig.loadBillingStatus().subscribe({
      next: (st) => {
        this.status.set(st);
        if (st && st.isEntitled && !st.requiresCheckout) {
          this.router.navigate(['/profiles'], { replaceUrl: true });
        } else {
          this.noticeMessage.set('Subscription is not active yet — complete checkout below to continue.');
        }
      },
    });
  }

  signOut(): void {
    this.authService.logout();
    this.router.navigate(['/auth']);
  }
}
