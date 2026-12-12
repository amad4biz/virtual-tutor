import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { BillingPlansResponse, BillingStatusResponse } from '../models/tutor.models';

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

  createCheckoutSession(interval: 'monthly' | 'annual'): Observable<{ sessionId: string; url: string }> {
    return this.http.post<{ sessionId: string; url: string }>('/api/billing/checkout', { interval });
  }

  createPortalSession(): Observable<{ url: string }> {
    return this.http.post<{ url: string }>('/api/billing/portal', {});
  }
}
