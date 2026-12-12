import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import {
  AdminFamilyRow,
  AdminOverviewResponse,
  AppErrorLogItem,
  EmailUpdateFrequency,
  ModuleAccessTier,
  ModuleDefinition,
  PlatformFeatureConfig,
} from '../../core/models/tutor.models';
import { AdminService } from '../../core/services/admin.service';
import { AuthService } from '../../core/services/auth.service';
import { PlatformConfigService } from '../../core/services/platform-config.service';

export type AdminTab = 'features' | 'errors' | 'emails' | 'families';

@Component({
  selector: 'app-admin-console',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './admin-console.component.html',
  styleUrl: './admin-console.component.css',
})
export class AdminConsoleComponent implements OnInit {
  private readonly adminService = inject(AdminService);
  private readonly authService = inject(AuthService);
  private readonly platformConfigService = inject(PlatformConfigService);
  private readonly sanitizer = inject(DomSanitizer);

  readonly parent = this.authService.parent;
  readonly activeTab = signal<AdminTab>('features');

  readonly overview = signal<AdminOverviewResponse | null>(null);
  readonly isLoading = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly noticeMessage = signal<string | null>(null);

  // Feature & Payment controls
  readonly isSavingConfig = signal<boolean>(false);
  readonly trialDaysInput = signal<number>(7);

  // Error Logs tab state
  readonly errorLogs = signal<AppErrorLogItem[]>([]);
  readonly totalErrorLogs = signal<number>(0);
  readonly openErrors24h = signal<number>(0);
  readonly totalOpenErrors = signal<number>(0);
  readonly isLoadingErrors = signal<boolean>(false);
  readonly errorSeverityFilter = signal<string>('');
  readonly errorSourceFilter = signal<string>('');
  readonly errorResolvedFilter = signal<string>('false');
  readonly errorSearchQuery = signal<string>('');
  readonly expandedErrorId = signal<number | null>(null);
  readonly busyErrorId = signal<number | null>(null);
  readonly isClearingErrors = signal<boolean>(false);

  // Global email controls
  readonly isSavingGlobal = signal<boolean>(false);
  readonly maxManualPerDay = signal<number>(5);
  readonly previewPeriodDays = signal<number>(7);

  // Per-family action busy states
  readonly busyFamilyId = signal<number | null>(null);
  readonly sendingFamilyId = signal<number | null>(null);
  readonly previewingFamilyId = signal<number | null>(null);
  readonly updatingRoleId = signal<number | null>(null);

  // Live email preview drawer
  readonly showPreview = signal<boolean>(false);
  readonly previewSubject = signal<string>('');
  readonly previewHtml = signal<SafeHtml | null>(null);
  readonly previewFamilyName = signal<string>('');

  readonly isOwner = computed<boolean>(() => this.overview()?.viewerRole === 'owner');
  readonly platformConfig = computed<PlatformFeatureConfig | null>(
    () => this.overview()?.platformConfig || null
  );
  readonly moduleDefinitions = computed<ModuleDefinition[]>(
    () => this.overview()?.moduleDefinitions || []
  );
  readonly coreModules = computed<ModuleDefinition[]>(() =>
    this.moduleDefinitions().filter((m) => m.category === 'module')
  );
  readonly aiFeatures = computed<ModuleDefinition[]>(() =>
    this.moduleDefinitions().filter((m) => m.category === 'ai')
  );
  readonly paymentsEnabled = computed<boolean>(() =>
    Boolean(this.platformConfig()?.paymentsEnabled)
  );
  readonly enforcePaywall = computed<boolean>(() =>
    Boolean(this.platformConfig()?.enforcePaywall)
  );
  readonly globalEmailEnabled = computed<boolean>(() =>
    Boolean(this.overview()?.globalEmailSettings.emailSendingEnabled)
  );
  readonly schedulerEnabled = computed<boolean>(() =>
    Boolean(this.overview()?.globalEmailSettings.emailSchedulerEnabled)
  );

  ngOnInit(): void {
    this.loadOverview();
  }

  selectTab(tab: AdminTab): void {
    this.activeTab.set(tab);
    this.errorMessage.set(null);
    if (tab === 'errors') {
      this.loadErrorLogs();
    }
  }

  loadOverview(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.adminService.getOverview().subscribe({
      next: (data) => {
        this.isLoading.set(false);
        this.overview.set(data);
        this.maxManualPerDay.set(data.globalEmailSettings.maxManualPerDay);
        if (data.platformConfig) {
          this.trialDaysInput.set(data.platformConfig.trialDays || 7);
          this.platformConfigService.applyConfig({
            ...data.platformConfig,
            definitions: data.moduleDefinitions,
          });
        }
        this.openErrors24h.set(data.platformStats.openErrors24h ?? 0);
        this.totalOpenErrors.set(data.platformStats.totalOpenErrors ?? 0);
        if (this.activeTab() === 'errors') {
          this.loadErrorLogs();
        }
      },
      error: (err) => {
        this.isLoading.set(false);
        this.errorMessage.set(
          err?.error?.error || 'Could not load Admin Console. Make sure you have Owner or Admin access.'
        );
      },
    });
  }

  // =========================================================================
  // Features & Payments Controls
  // =========================================================================

  isModuleEnabled(key: string): boolean {
    const mod = this.platformConfig()?.modules?.[key];
    return mod ? mod.enabled !== false : true;
  }

  getModuleAccess(key: string): ModuleAccessTier {
    return this.platformConfig()?.modules?.[key]?.access === 'paid' ? 'paid' : 'free';
  }

  togglePaymentsEnabled(): void {
    if (this.isSavingConfig()) return;
    const next = !this.paymentsEnabled();
    this.savePlatformConfig(
      { paymentsEnabled: next },
      next
        ? '💳 Payments are now ENABLED. Parents can see plans and upgrade in the Parent Dashboard.'
        : '🆓 Payments are now OFF. All enabled modules are free and upgrade prompts are hidden.'
    );
  }

  toggleEnforcePaywall(): void {
    if (this.isSavingConfig() || !this.paymentsEnabled()) return;
    const next = !this.enforcePaywall();
    this.savePlatformConfig(
      { enforcePaywall: next },
      next
        ? '🔒 Paid-module paywall enforcement is now ON for expired-trial families.'
        : '🔓 Paywall enforcement is OFF. Families can explore Paid modules freely while still able to upgrade.'
    );
  }

  saveTrialDays(): void {
    if (this.isSavingConfig()) return;
    const days = Math.max(1, Math.min(30, Math.round(Number(this.trialDaysInput()) || 7)));
    this.savePlatformConfig(
      { trialDays: days },
      `✅ New family free trial length updated to ${days} days.`
    );
  }

  toggleModuleEnabled(def: ModuleDefinition): void {
    if (this.isSavingConfig()) return;
    const nextEnabled = !this.isModuleEnabled(def.key);
    this.savePlatformConfig(
      { modules: { [def.key]: { enabled: nextEnabled } } },
      nextEnabled
        ? `✅ Enabled ${def.label}.`
        : `⏸️ Disabled ${def.label} for non-admin families.`
    );
  }

  setModuleAccess(def: ModuleDefinition, access: ModuleAccessTier): void {
    if (this.isSavingConfig() || this.getModuleAccess(def.key) === access) return;
    this.savePlatformConfig(
      { modules: { [def.key]: { access } } },
      access === 'paid'
        ? `👑 Set ${def.label} to Paid (Family Pro).`
        : `🆓 Set ${def.label} to Free for all families.`
    );
  }

  private savePlatformConfig(
    patch: {
      paymentsEnabled?: boolean;
      enforcePaywall?: boolean;
      trialDays?: number;
      modules?: Record<string, { enabled?: boolean; access?: ModuleAccessTier }>;
    },
    successMsg: string
  ): void {
    this.isSavingConfig.set(true);
    this.errorMessage.set(null);
    this.noticeMessage.set(null);

    this.adminService.updatePlatformConfig(patch).subscribe({
      next: (res) => {
        this.isSavingConfig.set(false);
        this.overview.update((curr) =>
          curr
            ? {
                ...curr,
                platformConfig: res.platformConfig,
                moduleDefinitions: res.moduleDefinitions,
                stripeStatus: res.stripeStatus,
              }
            : curr
        );
        this.trialDaysInput.set(res.platformConfig.trialDays || 7);
        this.platformConfigService.applyConfig({
          ...res.platformConfig,
          definitions: res.moduleDefinitions,
        });
        this.noticeMessage.set(successMsg);
      },
      error: (err) => {
        this.isSavingConfig.set(false);
        this.errorMessage.set(err?.error?.error || 'Could not update feature configuration.');
      },
    });
  }

  // =========================================================================
  // Error Logs Controls
  // =========================================================================

  loadErrorLogs(): void {
    this.isLoadingErrors.set(true);
    this.errorMessage.set(null);

    this.adminService
      .getErrorLogs({
        severity: this.errorSeverityFilter(),
        source: this.errorSourceFilter(),
        resolved: this.errorResolvedFilter(),
        search: this.errorSearchQuery().trim(),
        limit: 75,
      })
      .subscribe({
        next: (res) => {
          this.isLoadingErrors.set(false);
          this.errorLogs.set(res.errors || []);
          this.totalErrorLogs.set(res.total || 0);
          this.openErrors24h.set(res.open24h || 0);
          this.totalOpenErrors.set(res.totalOpen || 0);
        },
        error: (err) => {
          this.isLoadingErrors.set(false);
          this.errorMessage.set(err?.error?.error || 'Could not load application error logs.');
        },
      });
  }

  toggleErrorExpanded(id: number): void {
    this.expandedErrorId.update((curr) => (curr === id ? null : id));
  }

  toggleErrorResolved(item: AppErrorLogItem): void {
    if (this.busyErrorId() === item.id) return;
    const nextResolved = !item.resolved;
    this.busyErrorId.set(item.id);
    this.errorMessage.set(null);

    this.adminService.resolveErrorLog(item.id, nextResolved).subscribe({
      next: () => {
        this.busyErrorId.set(null);
        this.noticeMessage.set(
          nextResolved ? `✅ Marked error #${item.id} resolved.` : `🔄 Re-opened error #${item.id}.`
        );
        this.loadErrorLogs();
      },
      error: (err) => {
        this.busyErrorId.set(null);
        this.errorMessage.set(err?.error?.error || 'Could not update error status.');
      },
    });
  }

  clearResolvedErrors(): void {
    if (!this.isOwner() || this.isClearingErrors()) return;
    this.isClearingErrors.set(true);
    this.errorMessage.set(null);

    this.adminService.clearErrorLogs('resolved').subscribe({
      next: (res) => {
        this.isClearingErrors.set(false);
        this.noticeMessage.set(`🧹 Cleared ${res.deletedCount} resolved error log(s).`);
        this.loadErrorLogs();
      },
      error: (err) => {
        this.isClearingErrors.set(false);
        this.errorMessage.set(err?.error?.error || 'Could not clear resolved error logs.');
      },
    });
  }

  // =========================================================================
  // Email & Family Controls
  // =========================================================================

  toggleGlobalEmailSending(): void {
    const current = this.overview();
    if (!current || this.isSavingGlobal()) return;

    const next = !current.globalEmailSettings.emailSendingEnabled;
    this.saveGlobalEmailSettings({ emailSendingEnabled: next });
  }

  toggleGlobalScheduler(): void {
    const current = this.overview();
    if (!current || this.isSavingGlobal()) return;

    const next = !current.globalEmailSettings.emailSchedulerEnabled;
    this.saveGlobalEmailSettings({ emailSchedulerEnabled: next });
  }

  saveMaxManualCap(): void {
    this.saveGlobalEmailSettings({ maxManualPerDay: this.maxManualPerDay() });
  }

  private saveGlobalEmailSettings(patch: {
    emailSendingEnabled?: boolean;
    emailSchedulerEnabled?: boolean;
    maxManualPerDay?: number;
  }): void {
    this.isSavingGlobal.set(true);
    this.errorMessage.set(null);
    this.noticeMessage.set(null);

    this.adminService.updateGlobalEmailSettings(patch).subscribe({
      next: (res) => {
        this.isSavingGlobal.set(false);
        this.overview.update((curr) =>
          curr
            ? {
                ...curr,
                globalEmailSettings: res.globalEmailSettings,
                providerStatus: res.providerStatus,
              }
            : curr
        );
        this.maxManualPerDay.set(res.globalEmailSettings.maxManualPerDay);
        this.noticeMessage.set(
          res.globalEmailSettings.emailSendingEnabled
            ? '✅ Global email sending is now ON.'
            : '⏸️ Global email sending is now OFF. No scheduled or manual emails will be sent.'
        );
      },
      error: (err) => {
        this.isSavingGlobal.set(false);
        this.errorMessage.set(err?.error?.error || 'Could not update global email settings.');
      },
    });
  }

  changeFamilyFrequency(family: AdminFamilyRow, frequency: EmailUpdateFrequency): void {
    this.busyFamilyId.set(family.parentId);
    this.errorMessage.set(null);
    this.noticeMessage.set(null);

    this.adminService
      .updateFamilyEmailPreferences(family.parentId, {
        ...family.emailPreferences,
        enabled: frequency !== 'off',
        frequency,
      })
      .subscribe({
        next: (res) => {
          this.busyFamilyId.set(null);
          this.overview.update((curr) => {
            if (!curr) return curr;
            const families = curr.families.map((f) =>
              f.parentId === family.parentId ? { ...f, emailPreferences: res.preferences } : f
            );
            return {
              ...curr,
              families,
              platformStats: {
                ...curr.platformStats,
                optedInFamilies: families.filter((f) => f.emailPreferences.enabled).length,
              },
            };
          });
          this.noticeMessage.set(
            res.preferences.enabled
              ? `✅ Enabled ${res.preferences.frequency} emails for ${family.name}.`
              : `⏸️ Turned off email updates for ${family.name}.`
          );
        },
        error: (err) => {
          this.busyFamilyId.set(null);
          this.errorMessage.set(err?.error?.error || 'Could not update family email setting.');
        },
      });
  }

  previewFamilyEmail(family: AdminFamilyRow): void {
    if (this.previewingFamilyId() !== null) return;
    this.previewingFamilyId.set(family.parentId);
    this.errorMessage.set(null);

    this.adminService.previewFamilyEmail(family.parentId, this.previewPeriodDays()).subscribe({
      next: (res) => {
        this.previewingFamilyId.set(null);
        this.previewFamilyName.set(family.name);
        this.previewSubject.set(res.subject);
        this.previewHtml.set(this.sanitizer.bypassSecurityTrustHtml(res.html));
        this.showPreview.set(true);
      },
      error: (err) => {
        this.previewingFamilyId.set(null);
        this.errorMessage.set(err?.error?.error || 'Could not build email preview.');
      },
    });
  }

  sendFamilyEmailNow(family: AdminFamilyRow): void {
    if (this.sendingFamilyId() !== null) return;
    this.sendingFamilyId.set(family.parentId);
    this.errorMessage.set(null);
    this.noticeMessage.set(null);

    this.adminService
      .sendFamilyEmailNow(
        family.parentId,
        this.previewPeriodDays(),
        family.emailPreferences.recipientEmails
      )
      .subscribe({
        next: (res) => {
          this.sendingFamilyId.set(null);
          if (res.status === 'sent') {
            this.noticeMessage.set(
              `📧 Sent progress email to ${res.recipients.join(', ')} (${family.name}) via ${res.provider}!`
            );
          } else {
            this.noticeMessage.set(
              res.note ||
                `Preview generated for ${family.name}. Add RESEND_API_KEY in Railway to deliver live emails.`
            );
            if (res.html) {
              this.previewFamilyName.set(family.name);
              this.previewSubject.set(res.subject);
              this.previewHtml.set(this.sanitizer.bypassSecurityTrustHtml(res.html));
              this.showPreview.set(true);
            }
          }
          this.loadOverview();
        },
        error: (err) => {
          this.sendingFamilyId.set(null);
          this.errorMessage.set(err?.error?.error || 'Could not send email right now.');
        },
      });
  }

  toggleAdminRole(family: AdminFamilyRow): void {
    if (!this.isOwner() || family.role === 'owner' || this.updatingRoleId() !== null) return;
    const nextRole = family.role === 'admin' ? 'parent' : 'admin';

    this.updatingRoleId.set(family.parentId);
    this.errorMessage.set(null);
    this.noticeMessage.set(null);

    this.adminService.updateUserRole(family.parentId, nextRole).subscribe({
      next: () => {
        this.updatingRoleId.set(null);
        this.overview.update((curr) =>
          curr
            ? {
                ...curr,
                families: curr.families.map((f) =>
                  f.parentId === family.parentId ? { ...f, role: nextRole } : f
                ),
              }
            : curr
        );
        this.noticeMessage.set(
          nextRole === 'admin'
            ? `🛡️ Granted Admin access to ${family.name}.`
            : `Updated ${family.name} back to Parent role.`
        );
      },
      error: (err) => {
        this.updatingRoleId.set(null);
        this.errorMessage.set(err?.error?.error || 'Could not update account role.');
      },
    });
  }

  closePreview(): void {
    this.showPreview.set(false);
  }
}
