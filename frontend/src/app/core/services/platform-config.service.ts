import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, of, tap } from 'rxjs';
import {
  BillingStatusResponse,
  IslamicAccessMode,
  ModuleDefinition,
  PlatformFeatureConfig,
} from '../models/tutor.models';

const DEFAULT_CONFIG: PlatformFeatureConfig = {
  paymentsEnabled: false,
  enforcePaywall: false,
  requireApprovalWhenFree: true,
  teacherSignupEnabled: false,
  islamicAccessMode: 'self_opt_in',
  trialDays: 7,
  modules: {
    math: { enabled: true, access: 'free' },
    reading: { enabled: true, access: 'free' },
    quests: { enabled: true, access: 'free' },
    finance: { enabled: true, access: 'paid' },
    islamic_studies: { enabled: false, access: 'free' },
    rewards: { enabled: true, access: 'free' },
    ai_homework_scan: { enabled: true, access: 'paid' },
    ai_story_maker: { enabled: true, access: 'paid' },
    ai_mini_lesson: { enabled: true, access: 'paid' },
    ai_hifz_recitation_check: { enabled: true, access: 'free' },
    elevenlabs_voice: { enabled: true, access: 'free' },
  },
  definitions: [],
  updatedAt: null,
};

const FRESH_TTL_MS = 15_000;

@Injectable({
  providedIn: 'root',
})
export class PlatformConfigService {
  private readonly http = inject(HttpClient);
  private configFetchedAt = 0;
  private billingFetchedAt = 0;

  readonly config = signal<PlatformFeatureConfig>(DEFAULT_CONFIG);
  readonly billingStatus = signal<BillingStatusResponse | null>(null);
  readonly loaded = signal<boolean>(false);
  readonly billingLoaded = signal<boolean>(false);

  readonly paymentsEnabled = computed<boolean>(() => Boolean(this.config().paymentsEnabled));
  readonly requireApprovalWhenFree = computed<boolean>(
    () => !this.paymentsEnabled() && this.config().requireApprovalWhenFree !== false
  );
  readonly teacherSignupEnabled = computed<boolean>(() =>
    Boolean(this.config().teacherSignupEnabled)
  );
  readonly islamicAccessMode = computed<IslamicAccessMode>(() =>
    this.config().islamicAccessMode === 'admin_only' ? 'admin_only' : 'self_opt_in'
  );
  readonly isIslamicSelfOptIn = computed<boolean>(
    () => this.islamicAccessMode() === 'self_opt_in'
  );
  readonly trialDays = computed<number>(() => this.config().trialDays || 7);
  readonly enforcePaywall = computed<boolean>(
    () => Boolean(this.config().paymentsEnabled && this.config().enforcePaywall)
  );
  readonly requiresCheckout = computed<boolean>(() => Boolean(this.billingStatus()?.requiresCheckout));
  readonly definitions = computed<ModuleDefinition[]>(() => this.config().definitions || []);

  loadConfig(): Observable<PlatformFeatureConfig> {
    return this.http.get<PlatformFeatureConfig>('/api/config/features').pipe(
      tap((cfg) => {
        if (cfg && cfg.modules) {
          this.config.set(cfg);
        }
        this.loaded.set(true);
        this.configFetchedAt = Date.now();
      }),
      catchError(() => {
        this.loaded.set(true);
        return of(this.config());
      })
    );
  }

  ensureConfigLoaded(force = false): Observable<PlatformFeatureConfig> {
    const isFresh = this.loaded() && Date.now() - this.configFetchedAt < FRESH_TTL_MS;
    if (!force && isFresh) {
      return of(this.config());
    }
    return this.loadConfig();
  }

  loadBillingStatus(): Observable<BillingStatusResponse | null> {
    return this.http.get<BillingStatusResponse>('/api/billing/status').pipe(
      tap((status) => {
        this.billingStatus.set(status);
        this.billingLoaded.set(true);
        this.billingFetchedAt = Date.now();
      }),
      catchError(() => {
        this.billingLoaded.set(true);
        return of(null);
      })
    );
  }

  ensureBillingStatus(force = false): Observable<BillingStatusResponse | null> {
    const isFresh =
      this.billingLoaded() &&
      Boolean(this.billingStatus()) &&
      Date.now() - this.billingFetchedAt < FRESH_TTL_MS;
    if (!force && isFresh) {
      return of(this.billingStatus());
    }
    return this.loadBillingStatus();
  }

  setBillingStatus(status: BillingStatusResponse | null): void {
    this.billingStatus.set(status);
    this.billingLoaded.set(Boolean(status));
    this.billingFetchedAt = status ? Date.now() : 0;
  }

  clearBillingStatus(): void {
    this.billingStatus.set(null);
    this.billingLoaded.set(false);
    this.billingFetchedAt = 0;
  }

  applyConfig(next: PlatformFeatureConfig): void {
    this.config.update((prev) => ({
      ...prev,
      ...next,
      definitions: next.definitions || prev.definitions,
    }));
    this.configFetchedAt = Date.now();
  }

  isModuleEnabled(moduleKey: string): boolean {
    const mod = this.config().modules?.[moduleKey];
    return mod ? mod.enabled !== false : true;
  }

  isModulePaid(moduleKey: string): boolean {
    const mod = this.config().modules?.[moduleKey];
    return mod?.access === 'paid';
  }

  getModuleLabel(moduleKey: string): string {
    const def = this.definitions().find((d) => d.key === moduleKey);
    return def?.label || moduleKey;
  }

  getLockReason(moduleKey: string, role?: string | null): 'disabled' | 'paid' | null {
    if (role === 'owner' || role === 'admin') {
      return null;
    }
    if (!this.isModuleEnabled(moduleKey)) {
      return 'disabled';
    }
    if (this.paymentsEnabled()) {
      const status = this.billingStatus();
      if (status && (!status.isEntitled || status.requiresCheckout)) {
        return 'paid';
      }
    }
    return null;
  }
}
