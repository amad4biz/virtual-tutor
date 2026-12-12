import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  AdminOverviewResponse,
  EmailProviderStatus,
  GlobalEmailSettings,
  ParentEmailPreferences,
  ParentEmailPreferencesResponse,
  ParentEmailPreviewResponse,
  ParentEmailSendResponse,
  UserRole,
} from '../models/tutor.models';

@Injectable({
  providedIn: 'root',
})
export class AdminService {
  private readonly http = inject(HttpClient);

  getOverview(): Observable<AdminOverviewResponse> {
    return this.http.get<AdminOverviewResponse>('/api/admin/overview');
  }

  updateGlobalEmailSettings(
    payload: Partial<GlobalEmailSettings>
  ): Observable<{ globalEmailSettings: GlobalEmailSettings; providerStatus: EmailProviderStatus }> {
    return this.http.put<{
      globalEmailSettings: GlobalEmailSettings;
      providerStatus: EmailProviderStatus;
    }>('/api/admin/settings/email', payload);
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

  updateUserRole(
    parentId: number,
    role: Extract<UserRole, 'parent' | 'admin'>
  ): Observable<{ parentId: number; role: UserRole }> {
    return this.http.patch<{ parentId: number; role: UserRole }>(
      `/api/admin/users/${parentId}/role`,
      { role }
    );
  }
}
