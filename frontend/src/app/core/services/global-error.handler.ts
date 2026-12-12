import { HttpErrorResponse } from '@angular/common/http';
import { ErrorHandler, Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';

const TOKEN_STORAGE_KEY = 'professor_owl_auth_token';
const DEDUPE_WINDOW_MS = 10_000;

@Injectable()
export class GlobalErrorHandler implements ErrorHandler {
  private readonly recentFingerprints = new Map<string, number>();

  handleError(error: unknown): void {
    console.error('[Tutor Balal Error]', error);

    // Skip expected client-side HTTP 4xx validation/auth errors (server already logs 5xx & 429)
    if (error instanceof HttpErrorResponse) {
      if (error.status < 500) return;
    }

    const message = this.extractMessage(error);
    if (!message || message.includes('/api/client-errors')) return;

    const now = Date.now();
    const fingerprint = `${window.location?.pathname || '/'}:${message.slice(0, 120)}`;
    const lastSent = this.recentFingerprints.get(fingerprint) || 0;
    if (now - lastSent < DEDUPE_WINDOW_MS) return;
    this.recentFingerprints.set(fingerprint, now);

    const apiBase = environment.apiBaseUrl ? environment.apiBaseUrl.replace(/\/+$/, '') : '';
    const url = `${apiBase}/api/client-errors`;

    let token: string | null = null;
    try {
      token = localStorage.getItem(TOKEN_STORAGE_KEY);
    } catch {
      token = null;
    }

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const stack = error instanceof Error ? error.stack || null : null;
    const statusCode = error instanceof HttpErrorResponse ? error.status : null;

    void fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        severity: 'error',
        statusCode,
        method: 'UI',
        path: window.location?.pathname || '/',
        errorCode: error instanceof HttpErrorResponse ? `HTTP_${error.status}` : 'RUNTIME_ERROR',
        message: message.slice(0, 500),
        stack: stack ? stack.slice(0, 2500) : null,
      }),
    }).catch(() => {
      // Never throw inside error handler
    });
  }

  private extractMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      return error.error?.error || error.message || `HTTP ${error.status}`;
    }
    if (error instanceof Error) {
      return error.message || error.name || 'Runtime error';
    }
    if (typeof error === 'string') {
      return error;
    }
    try {
      return JSON.stringify(error);
    } catch {
      return 'Unknown runtime error';
    }
  }
}
