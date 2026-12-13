import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  BillingPlansResponse,
  BillingStatusResponse,
  PromoCodeInfo,
} from '../models/tutor.models';

@Injectable({
  providedIn: 'root',
})
export class BillingService {
  private readonly http = inject(HttpClient);

  getPlans(): Observable<BillingPlansResponse> {
    return this.http.get<BillingPlansResponse>('/api/billing/plans');
  }

  getStatus(): Observable<BillingStatusResponse> {
    return this.http.get<BillingStatusResponse>('/api/billing/status');
  }

  validatePromoCode(code: string): Observable<PromoCodeInfo> {
    return this.http.post<PromoCodeInfo>('/api/billing/validate-promo', { code });
  }

  createCheckoutSession(
    interval: 'monthly' | 'annual',
    promoCode?: string
  ): Observable<{ sessionId: string; url: string; appliedPromo?: PromoCodeInfo | null }> {
    return this.http.post<{ sessionId: string; url: string; appliedPromo?: PromoCodeInfo | null }>(
      '/api/billing/checkout',
      {
        interval,
        ...(promoCode ? { promoCode } : {}),
      }
    );
  }

  verifyCheckoutSession(sessionId: string): Observable<BillingStatusResponse> {
    return this.http.post<BillingStatusResponse>('/api/billing/verify-session', { sessionId });
  }

  createPortalSession(): Observable<{ url: string }> {
    return this.http.post<{ url: string }>('/api/billing/portal', {});
  }
}
