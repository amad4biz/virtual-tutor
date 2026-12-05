import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../services/auth.service';

const PUBLIC_AUTH_401_ENDPOINTS = [
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/verify-pin',
  '/api/auth/pin',
];

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const token = authService.token();

  const isRelativeApi = req.url.startsWith('/api');
  const resolvedUrl =
    isRelativeApi && environment.apiBaseUrl
      ? `${environment.apiBaseUrl.replace(/\/+$/, '')}${req.url}`
      : req.url;

  const authReq = isRelativeApi
    ? req.clone({
        url: resolvedUrl,
        ...(token ? { setHeaders: { Authorization: `Bearer ${token}` } } : {}),
      })
    : req;

  return next(authReq).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && err.status === 401) {
        const isFormAuthCheck = PUBLIC_AUTH_401_ENDPOINTS.some((path) =>
          req.url.startsWith(path)
        );
        if (!isFormAuthCheck && authService.isAuthenticated()) {
          authService.logout(true);
        }
      }
      return throwError(() => err);
    })
  );
};
