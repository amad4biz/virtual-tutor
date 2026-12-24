import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  AdminErrorLogsResponse,
  AdminOverviewResponse,
  ApprovalStatus,
  EmailProviderStatus,
  GlobalEmailSettings,
  ModuleDefinition,
  ParentEmailPreferences,
  ParentEmailPreferencesResponse,
  ParentEmailPreviewResponse,
  ParentEmailSendResponse,
  PlatformFeatureConfig,
  PromoCodeInfo,
  StripeConfigStatus,
  UserRole,
} from '../models/tutor.models';

export interface AdminConfigResponse {
  platformConfig: PlatformFeatureConfig;
  moduleDefinitions: ModuleDefinition[];
  stripeStatus: StripeConfigStatus;
}

@Injectable({
  providedIn: 'root',
})
export class AdminService {
  private readonly http = inject(HttpClient);

  getOverview(): Observable<AdminOverviewResponse> {
    return this.http.get<AdminOverviewResponse>('/api/admin/overview');
  }

  getPlatformConfig(): Observable<AdminConfigResponse> {
    return this.http.get<AdminConfigResponse>('/api/admin/config');
  }

  updatePlatformConfig(patch: {
    paymentsEnabled?: boolean;
    enforcePaywall?: boolean;
    requireApprovalWhenFree?: boolean;
    teacherSignupEnabled?: boolean;
    islamicAccessMode?: 'self_opt_in' | 'admin_only';
    trialDays?: number;
    modules?: Record<string, { enabled?: boolean; access?: 'free' | 'paid' }>;
  }): Observable<AdminConfigResponse> {
    return this.http.put<AdminConfigResponse>('/api/admin/config', patch);
  }

  getErrorLogs(filters?: {
    severity?: string;
    source?: string;
    resolved?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }): Observable<AdminErrorLogsResponse> {
    let params = new HttpParams();
    if (filters?.severity) params = params.set('severity', filters.severity);
    if (filters?.source) params = params.set('source', filters.source);
    if (filters?.resolved) params = params.set('resolved', filters.resolved);
    if (filters?.search) params = params.set('search', filters.search);
    if (filters?.limit) params = params.set('limit', String(filters.limit));
    if (filters?.offset) params = params.set('offset', String(filters.offset));
    return this.http.get<AdminErrorLogsResponse>('/api/admin/errors', { params });
  }

  resolveErrorLog(id: number, resolved: boolean): Observable<{ id: number; resolved: boolean }> {
    return this.http.patch<{ id: number; resolved: boolean }>(
      `/api/admin/errors/${id}/resolve`,
      { resolved }
    );
  }

  clearErrorLogs(mode: 'resolved' | 'all' = 'resolved'): Observable<{ deletedCount: number; mode: string }> {
    return this.http.delete<{ deletedCount: number; mode: string }>('/api/admin/errors', {
      params: new HttpParams().set('mode', mode),
    });
  }

  updateGlobalEmailSettings(
    payload: Partial<GlobalEmailSettings>
  ): Observable<{ globalEmailSettings: GlobalEmailSettings; providerStatus: EmailProviderStatus }> {
    return this.http.put<{
      globalEmailSettings: GlobalEmailSettings;
      providerStatus: EmailProviderStatus;
    }>('/api/admin/settings/email', payload);
  }

  sendAdminTestEmail(to?: string): Observable<{
    provider: string;
    status: 'sent' | 'preview';
    to: string;
    messageId: string | null;
    note?: string;
    providerStatus: EmailProviderStatus;
  }> {
    return this.http.post<{
      provider: string;
      status: 'sent' | 'preview';
      to: string;
      messageId: string | null;
      note?: string;
      providerStatus: EmailProviderStatus;
    }>('/api/admin/settings/email-test', to ? { to } : {});
  }

  updateFamilyEmailPreferences(
    parentId: number,
    payload: Partial<ParentEmailPreferences>
  ): Observable<ParentEmailPreferencesResponse> {
    return this.http.put<ParentEmailPreferencesResponse>(
      `/api/admin/families/${parentId}/email`,
      payload
    );
  }

  previewFamilyEmail(
    parentId: number,
    periodDays = 7
  ): Observable<ParentEmailPreviewResponse> {
    return this.http.post<ParentEmailPreviewResponse>(
      `/api/admin/families/${parentId}/email-preview`,
      { periodDays }
    );
  }

  sendFamilyEmailNow(
    parentId: number,
    periodDays = 7,
    recipientEmails?: string
  ): Observable<ParentEmailSendResponse> {
    return this.http.post<ParentEmailSendResponse>(
      `/api/admin/families/${parentId}/email-send`,
      { periodDays, recipientEmails }
    );
  }

  createTeacher(payload: {
    name: string;
    email: string;
    password: string;
    pinCode: string;
    classroomName?: string;
    compedAccess?: boolean;
    islamicStudiesEnabled?: boolean;
  }): Observable<{
    teacher: {
      parentId: number;
      name: string;
      email: string;
      role: UserRole;
      classroomName: string | null;
      approvalStatus: ApprovalStatus;
      compedAccess: boolean;
    };
  }> {
    return this.http.post<{
      teacher: {
        parentId: number;
        name: string;
        email: string;
        role: UserRole;
        classroomName: string | null;
        approvalStatus: ApprovalStatus;
        compedAccess: boolean;
      };
    }>('/api/admin/teachers', payload);
  }

  updateUserRole(
    parentId: number,
    role: Extract<UserRole, 'parent' | 'teacher' | 'admin'>
  ): Observable<{ parentId: number; role: UserRole }> {
    return this.http.patch<{ parentId: number; role: UserRole }>(
      `/api/admin/users/${parentId}/role`,
      { role }
    );
  }

  updateFamilyApproval(
    parentId: number,
    status: ApprovalStatus,
    reason?: string
  ): Observable<{ parentId: number; approvalStatus: ApprovalStatus; rejectionReason: string | null }> {
    return this.http.patch<{
      parentId: number;
      approvalStatus: ApprovalStatus;
      rejectionReason: string | null;
    }>(`/api/admin/families/${parentId}/approval`, { status, reason });
  }

  deleteFamily(parentId: number): Observable<{ deleted: boolean; parentId: number }> {
    return this.http.delete<{ deleted: boolean; parentId: number }>(
      `/api/admin/families/${parentId}`
    );
  }

  setFamilyIslamicAccess(
    parentId: number,
    enabled: boolean
  ): Observable<{ parentId: number; islamicStudiesEnabled: boolean }> {
    return this.http.patch<{ parentId: number; islamicStudiesEnabled: boolean }>(
      `/api/admin/families/${parentId}/islamic-access`,
      { enabled }
    );
  }

  setFamilyCompedAccess(
    parentId: number,
    comped: boolean
  ): Observable<{
    parentId: number;
    comped: boolean;
    subscription: {
      planTier: string;
      status: string;
      trialEndsAt: string | null;
      hasStripeSubscription?: boolean;
    };
  }> {
    return this.http.patch<{
      parentId: number;
      comped: boolean;
      subscription: {
        planTier: string;
        status: string;
        trialEndsAt: string | null;
        hasStripeSubscription?: boolean;
      };
    }>(`/api/admin/families/${parentId}/subscription`, { comped });
  }

  getPromoCodes(): Observable<{ stripeConfigured: boolean; promoCodes: PromoCodeInfo[] }> {
    return this.http.get<{ stripeConfigured: boolean; promoCodes: PromoCodeInfo[] }>(
      '/api/admin/promo-codes'
    );
  }

  createPromoCode(payload: {
    code: string;
    percentOff: number;
    duration: 'forever' | 'once' | 'repeating';
    durationInMonths?: number | null;
    maxRedemptions?: number | null;
    expiresInDays?: number | null;
  }): Observable<{ promoCode: PromoCodeInfo }> {
    return this.http.post<{ promoCode: PromoCodeInfo }>('/api/admin/promo-codes', payload);
  }

  deactivatePromoCode(id: string): Observable<{ promoCode: PromoCodeInfo }> {
    return this.http.delete<{ promoCode: PromoCodeInfo }>(`/api/admin/promo-codes/${id}`);
  }
}
