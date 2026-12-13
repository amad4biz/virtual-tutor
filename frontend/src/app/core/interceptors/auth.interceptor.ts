import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../services/auth.service';

const PUBLIC_AUTH_401_ENDPOINTS = [
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/verify-pin',
  '/api/auth/pin',
  '/api/auth/forgot-password',
  '/api/auth/reset-password',
  '/api/auth/resend-verification',
  '/api/auth/account',
];

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const token = authService.token();
  const pinToken = authService.parentPinToken();

  const isRelativeApi = req.url.startsWith('/api');
  const resolvedUrl =
    isRelativeApi && environment.apiBaseUrl
      ? `${environment.apiBaseUrl.replace(/\/+$/, '')}${req.url}`
      : req.url;

  const headers: Record<string, string> = {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (pinToken) {
    headers['X-Parent-Pin-Token'] = pinToken;
  }

  const authReq = isRelativeApi
    ? req.clone({
        url: resolvedUrl,
        ...(Object.keys(headers).length > 0 ? { setHeaders: headers } : {}),
      })
    : req;

  return next(authReq).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse) {
        if (err.status === 401) {
          const isFormAuthCheck = PUBLIC_AUTH_401_ENDPOINTS.some((path) =>
            req.url.startsWith(path)
          );
          if (!isFormAuthCheck && authService.isAuthenticated()) {
            authService.logout(true);
          }
        } else if (err.status === 402 && err.error?.code === 'SUBSCRIPTION_REQUIRED') {
          if (authService.isAuthenticated() && !router.url.startsWith('/subscribe')) {
            void router.navigate(['/subscribe']);
          }
        } else if (err.status === 403 && err.error?.code === 'MODULE_DISABLED') {
          const moduleKey = err.error?.moduleKey || 'math';
          void router.navigate(['/locked', moduleKey], { queryParams: { reason: 'disabled' } });
        } else if (err.status === 403 && err.error?.code === 'EMAIL_NOT_VERIFIED') {
          const isFormAuthCheck = PUBLIC_AUTH_401_ENDPOINTS.some((path) =>
            req.url.startsWith(path)
          );
          if (!isFormAuthCheck && authService.isAuthenticated()) {
            authService.logout(true);
          }
        } else if (err.status === 403 && err.error?.code === 'PARENT_PIN_REQUIRED') {
          authService.lockParentDashboard();
        }
      }
      return throwError(() => err);
    })
  );
};
