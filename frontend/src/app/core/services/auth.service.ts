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
  readonly parentPinUnlocked = signal<boolean>(this.readPinUnlock());

  readonly isAuthenticated = computed<boolean>(() => Boolean(this.token()));

  private readStoredToken(): string | null {
    try {
      return localStorage.getItem(TOKEN_STORAGE_KEY);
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

  private readPinUnlock(): boolean {
    try {
      return sessionStorage.getItem(PIN_UNLOCK_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  }

  private persistSession(res: AuthResponse): void {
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
        this.lockParentDashboard();
        this.persistSession(res);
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

  verifyPin(pinCode: string): Observable<{ verified: boolean }> {
    return this.http
      .post<{ verified: boolean }>('/api/auth/verify-pin', { pinCode })
      .pipe(
        tap((res) => {
          if (res.verified) {
            this.parentPinUnlocked.set(true);
            try {
              sessionStorage.setItem(PIN_UNLOCK_STORAGE_KEY, 'true');
            } catch {
              // Ignore
            }
          }
        })
      );
  }

  updatePin(payload: {
    currentPin?: string;
    currentPassword?: string;
    newPin: string;
  }): Observable<{ updated: boolean }> {
    return this.http.put<{ updated: boolean }>('/api/auth/pin', payload);
  }

  lockParentDashboard(): void {
    this.parentPinUnlocked.set(false);
    try {
      sessionStorage.removeItem(PIN_UNLOCK_STORAGE_KEY);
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
