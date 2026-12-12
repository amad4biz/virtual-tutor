import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, of, tap } from 'rxjs';
import {
  BillingStatusResponse,
  ModuleDefinition,
  PlatformFeatureConfig,
} from '../models/tutor.models';

const DEFAULT_CONFIG: PlatformFeatureConfig = {
  paymentsEnabled: false,
  enforcePaywall: false,
  requireApprovalWhenFree: true,
  trialDays: 7,
  modules: {
    math: { enabled: true, access: 'free' },
    reading: { enabled: true, access: 'free' },
    quests: { enabled: true, access: 'free' },
    finance: { enabled: true, access: 'paid' },
    rewards: { enabled: true, access: 'free' },
    ai_homework_scan: { enabled: true, access: 'paid' },
    ai_story_maker: { enabled: true, access: 'paid' },
    ai_mini_lesson: { enabled: true, access: 'paid' },
    elevenlabs_voice: { enabled: true, access: 'free' },
  },
  definitions: [],
  updatedAt: null,
};

@Injectable({
  providedIn: 'root',
})
export class PlatformConfigService {
  private readonly http = inject(HttpClient);

  readonly config = signal<PlatformFeatureConfig>(DEFAULT_CONFIG);
  readonly billingStatus = signal<BillingStatusResponse | null>(null);
  readonly loaded = signal<boolean>(false);

  readonly paymentsEnabled = computed<boolean>(() => Boolean(this.config().paymentsEnabled));
  readonly requireApprovalWhenFree = computed<boolean>(
    () => !this.paymentsEnabled() && this.config().requireApprovalWhenFree !== false
  );
  readonly trialDays = computed<number>(() => this.config().trialDays || 7);
  readonly enforcePaywall = computed<boolean>(
    () => Boolean(this.config().paymentsEnabled && this.config().enforcePaywall)
  );
  readonly definitions = computed<ModuleDefinition[]>(() => this.config().definitions || []);

  loadConfig(): Observable<PlatformFeatureConfig> {
    return this.http.get<PlatformFeatureConfig>('/api/config/features').pipe(
      tap((cfg) => {
        if (cfg && cfg.modules) {
          this.config.set(cfg);
        }
        this.loaded.set(true);
      }),
      catchError(() => {
        this.loaded.set(true);
        return of(this.config());
      })
    );
  }

  loadBillingStatus(): Observable<BillingStatusResponse | null> {
    return this.http.get<BillingStatusResponse>('/api/billing/status').pipe(
      tap((status) => this.billingStatus.set(status)),
      catchError(() => of(null))
    );
  }

  clearBillingStatus(): void {
    this.billingStatus.set(null);
  }

  applyConfig(next: PlatformFeatureConfig): void {
    this.config.update((prev) => ({
      ...prev,
      ...next,
      definitions: next.definitions || prev.definitions,
    }));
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
    if (this.enforcePaywall() && this.isModulePaid(moduleKey)) {
      const status = this.billingStatus();
      if (status && !status.isEntitled) {
        return 'paid';
      }
    }
    return null;
  }
}
