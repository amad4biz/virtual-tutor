import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, of, tap } from 'rxjs';
import {
  AuthResponse,
  LoginPayload,
  ParentAccount,
  RegisterPayload,
  StudentProfile,
} from '../models/tutor.models';
import { DashboardService } from './dashboard.service';
import { HomeworkUploadService } from './homework-upload.service';

const TOKEN_STORAGE_KEY = 'professor_owl_auth_token';
const PARENT_STORAGE_KEY = 'professor_owl_auth_parent';
const PIN_UNLOCK_STORAGE_KEY = 'professor_owl_parent_pin_unlocked';
const PIN_TOKEN_STORAGE_KEY = 'professor_owl_parent_pin_token';

function isJwtValid(token: string | null): boolean {
  if (!token) return false;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = atob(base64);
    const payload = JSON.parse(json) as { exp?: number };
    if (typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now()) {
      return false;
    }
    return true;
  } catch {
    return true;
  }
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly dashboardService = inject(DashboardService);
  private readonly homeworkService = inject(HomeworkUploadService);

  readonly token = signal<string | null>(this.readStoredToken());
  readonly parent = signal<ParentAccount | null>(this.readStoredParent());
  readonly parentPinToken = signal<string | null>(this.readPinToken());
  readonly parentPinUnlocked = computed<boolean>(() => Boolean(this.parentPinToken()));

  readonly isAuthenticated = computed<boolean>(() => isJwtValid(this.token()));

  private readStoredToken(): string | null {
    try {
      const raw = localStorage.getItem(TOKEN_STORAGE_KEY);
      if (raw && !isJwtValid(raw)) {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        localStorage.removeItem(PARENT_STORAGE_KEY);
        return null;
      }
      return raw;
    } catch {
      return null;
    }
  }

  private readStoredParent(): ParentAccount | null {
    try {
      const raw = localStorage.getItem(PARENT_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as ParentAccount) : null;
    } catch {
      return null;
    }
  }

  private readPinToken(): string | null {
    try {
      return sessionStorage.getItem(PIN_TOKEN_STORAGE_KEY);
    } catch {
      return null;
    }
  }

  private persistSession(res: AuthResponse): void {
    if (!res.token) return;
    this.token.set(res.token);
    this.parent.set(res.parent);
    try {
      localStorage.setItem(TOKEN_STORAGE_KEY, res.token);
      localStorage.setItem(PARENT_STORAGE_KEY, JSON.stringify(res.parent));
    } catch {
      // Ignore storage quota errors
    }
    this.dashboardService.setStudentsFromAuth(res.students, res.parent.id);
  }

  login(payload: LoginPayload): Observable<AuthResponse> {
    return this.http.post<AuthResponse>('/api/auth/login', payload).pipe(
      tap((res) => {
        this.lockParentDashboard();
        this.persistSession(res);
      })
    );
  }

  register(payload: RegisterPayload): Observable<AuthResponse> {
    return this.http.post<AuthResponse>('/api/auth/register', payload).pipe(
      tap((res) => {
        if (!res.pendingApproval && !res.requiresEmailVerification && res.token) {
          this.lockParentDashboard();
          this.persistSession(res);
        }
      })
    );
  }

  refreshMe(): Observable<{ parent: ParentAccount; students: StudentProfile[] } | null> {
    if (!this.token()) return of(null);
    return this.http
      .get<{ parent: ParentAccount; students: StudentProfile[] }>('/api/auth/me')
      .pipe(
        tap((res) => {
          this.parent.set(res.parent);
          try {
            localStorage.setItem(PARENT_STORAGE_KEY, JSON.stringify(res.parent));
          } catch {
            // Ignore
          }
          this.dashboardService.setStudentsFromAuth(res.students, res.parent.id);
        }),
        catchError(() => of(null))
      );
  }

  updateFamilyPreferences(payload: {
    islamicStudiesEnabled?: boolean;
    codingEnabled?: boolean;
    profileSwitchPinRequired?: boolean;
  }): Observable<{ parent: ParentAccount }> {
    return this.http.put<{ parent: ParentAccount }>('/api/auth/preferences', payload).pipe(
      tap((res) => {
        if (res.parent) {
          this.parent.set(res.parent);
          try {
            localStorage.setItem(PARENT_STORAGE_KEY, JSON.stringify(res.parent));
          } catch {
            // Ignore
          }
        }
      })
    );
  }

  verifyPin(pinCode: string): Observable<{ verified: boolean; pinToken?: string }> {
    return this.http
      .post<{ verified: boolean; pinToken?: string }>('/api/auth/verify-pin', { pinCode })
      .pipe(
        tap((res) => {
          if (res.verified && res.pinToken) {
            this.parentPinToken.set(res.pinToken);
            try {
              sessionStorage.setItem(PIN_TOKEN_STORAGE_KEY, res.pinToken);
              sessionStorage.setItem(PIN_UNLOCK_STORAGE_KEY, 'true');
            } catch {
              // Ignore
            }
          }
        })
      );
  }

  /**
   * One-shot Parent PIN check for switching child profiles or signing out,
   * without leaving the Parent Dashboard unlocked in sessionStorage.
   */
  verifyPinOneShot(pinCode: string): Observable<{ verified: boolean }> {
    return this.http.post<{ verified: boolean }>('/api/auth/verify-pin', { pinCode });
  }

  updatePin(payload: {
    currentPin?: string;
    currentPassword?: string;
    newPin: string;
  }): Observable<{ updated: boolean; pinToken?: string }> {
    return this.http.put<{ updated: boolean; pinToken?: string }>('/api/auth/pin', payload).pipe(
      tap((res) => {
        if (res.updated && res.pinToken) {
          this.parentPinToken.set(res.pinToken);
          try {
            sessionStorage.setItem(PIN_TOKEN_STORAGE_KEY, res.pinToken);
            sessionStorage.setItem(PIN_UNLOCK_STORAGE_KEY, 'true');
          } catch {
            // Ignore
          }
        }
      })
    );
  }

  forgotPassword(email: string): Observable<{ sent: boolean; message: string; devResetToken?: string }> {
    return this.http.post<{ sent: boolean; message: string; devResetToken?: string }>(
      '/api/auth/forgot-password',
      { email }
    );
  }

  resetPassword(token: string, newPassword: string): Observable<{ reset: boolean; message: string }> {
    return this.http.post<{ reset: boolean; message: string }>('/api/auth/reset-password', {
      token,
      newPassword,
    });
  }

  resendVerificationEmail(
    email?: string
  ): Observable<{ sent?: boolean; verified?: boolean; message: string; devVerifyUrl?: string }> {
    return this.http.post<{
      sent?: boolean;
      verified?: boolean;
      message: string;
      devVerifyUrl?: string;
    }>('/api/auth/resend-verification', email ? { email } : {});
  }

  deleteAccount(password: string, pinCode: string): Observable<{ deleted: boolean; message: string }> {
    return this.http
      .delete<{ deleted: boolean; message: string }>('/api/auth/account', {
        headers: { 'X-Confirm-Pin': pinCode },
        body: { password, pinCode },
      })
      .pipe(
        tap((res) => {
          if (res.deleted) {
            this.logout(true);
          }
        })
      );
  }

  lockParentDashboard(): void {
    this.parentPinToken.set(null);
    try {
      sessionStorage.removeItem(PIN_UNLOCK_STORAGE_KEY);
      sessionStorage.removeItem(PIN_TOKEN_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }

  logout(redirect = true): void {
    this.token.set(null);
    this.parent.set(null);
    this.lockParentDashboard();
    this.homeworkService.setActiveSession(null);
    this.dashboardService.clearSession();

    try {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(PARENT_STORAGE_KEY);
    } catch {
      // Ignore
    }

    if (redirect) {
      this.router.navigate(['/auth']);
    }
  }
}
