import { CommonModule } from '@angular/common';
import { Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import {
  ActivitySegment,
  AdminEngagementStats,
  AdminFamilyRow,
  AdminOverviewResponse,
  AppErrorLogItem,
  ApprovalStatus,
  EmailUpdateFrequency,
  ModuleAccessTier,
  ModuleDefinition,
  PlatformFeatureConfig,
  PromoCodeInfo,
} from '../../core/models/tutor.models';
import { AdminService } from '../../core/services/admin.service';
import { AuthService } from '../../core/services/auth.service';
import { PlatformConfigService } from '../../core/services/platform-config.service';

export type AdminTab = 'usage' | 'features' | 'errors' | 'emails' | 'families';
export type UsageSegmentFilter = 'all' | ActivitySegment;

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
  readonly activeTab = signal<AdminTab>('usage');

  readonly overview = signal<AdminOverviewResponse | null>(null);
  readonly isLoading = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly noticeMessage = signal<string | null>(null);

  // Usage & Approvals filters
  readonly usageSegmentFilter = signal<UsageSegmentFilter>('all');
  readonly usageSearchQuery = signal<string>('');
  readonly updatingApprovalId = signal<number | null>(null);
  readonly updatingSubId = signal<number | null>(null);
  readonly deletingFamilyId = signal<number | null>(null);

  // Feature & Payment controls
  readonly isSavingConfig = signal<boolean>(false);
  readonly trialDaysInput = signal<number>(7);

  // Stripe Promo / VIP Discount Codes state
  readonly promoCodes = signal<PromoCodeInfo[]>([]);
  readonly isLoadingPromos = signal<boolean>(false);
  readonly isCreatingPromo = signal<boolean>(false);
  readonly deactivatingPromoId = signal<string | null>(null);
  readonly newPromoCode = signal<string>('');
  readonly newPromoPercent = signal<number>(100);
  readonly newPromoDuration = signal<'forever' | 'once' | 'repeating'>('forever');
  readonly newPromoMonths = signal<number>(3);
  readonly newPromoMaxUses = signal<number | string | null>(null);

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
  readonly isSendingTestEmail = signal<boolean>(false);
  readonly maxManualPerDay = signal<number>(5);
  readonly previewPeriodDays = signal<number>(7);

  // Per-family action busy states
  readonly busyFamilyId = signal<number | null>(null);
  readonly sendingFamilyId = signal<number | null>(null);
  readonly previewingFamilyId = signal<number | null>(null);
  readonly updatingRoleId = signal<number | null>(null);
  readonly updatingIslamicId = signal<number | null>(null);

  // Add Teacher form state
  readonly showAddTeacherForm = signal<boolean>(false);
  readonly newTeacherName = signal<string>('');
  readonly newTeacherEmail = signal<string>('');
  readonly newTeacherPassword = signal<string>('');
  readonly newTeacherPin = signal<string>('1234');
  readonly newTeacherClassroom = signal<string>('');
  readonly newTeacherComped = signal<boolean>(true);
  readonly isCreatingTeacher = signal<boolean>(false);

  // Live email preview modal dialog
  readonly showPreview = signal<boolean>(false);
  readonly previewSubject = signal<string>('');
  readonly previewHtml = signal<SafeHtml | null>(null);
  readonly previewFamilyName = signal<string>('');
  readonly previewFamily = signal<AdminFamilyRow | null>(null);
  readonly previewViewport = signal<'desktop' | 'mobile'>('desktop');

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
  readonly requireApprovalWhenFree = computed<boolean>(
    () => this.platformConfig()?.requireApprovalWhenFree !== false
  );
  readonly teacherSignupEnabled = computed<boolean>(() =>
    Boolean(this.platformConfig()?.teacherSignupEnabled)
  );
  readonly islamicAccessMode = computed<'self_opt_in' | 'admin_only'>(() =>
    this.platformConfig()?.islamicAccessMode === 'admin_only' ? 'admin_only' : 'self_opt_in'
  );
  readonly approvalGateActive = computed<boolean>(
    () => !this.paymentsEnabled() && this.requireApprovalWhenFree()
  );
  readonly enforcePaywall = computed<boolean>(() =>
    Boolean(this.platformConfig()?.enforcePaywall)
  );
  readonly engagement = computed<AdminEngagementStats>(() => {
    const stats = this.overview()?.engagementStats;
    if (stats) return stats;
    const total = this.overview()?.families.length || 0;
    return {
      totalSignups: total,
      approvedFamilies: total,
      pendingApprovalCount: 0,
      rejectedCount: 0,
      active7dCount: 0,
      coolingCount: 0,
      notUsingCount: total,
      neverStartedCount: total,
      signupsLast7d: 0,
      signupsLast30d: 0,
    };
  });
  readonly activeRatePct = computed<number>(() => {
    const approved = this.engagement().approvedFamilies;
    return approved > 0 ? Math.round((this.engagement().active7dCount / approved) * 100) : 0;
  });
  readonly pendingFamilies = computed<AdminFamilyRow[]>(() =>
    (this.overview()?.families || []).filter((f) => f.activitySegment === 'pending')
  );
  readonly filteredUsageFamilies = computed<AdminFamilyRow[]>(() => {
    const all = this.overview()?.families || [];
    const seg = this.usageSegmentFilter();
    const q = this.usageSearchQuery().trim().toLowerCase();
    return all.filter((f) => {
      if (seg !== 'all' && f.activitySegment !== seg) return false;
      if (q) {
        const hay = `${f.name} ${f.email} ${f.studentNames || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  });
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
    } else if (tab === 'features') {
      this.loadPromoCodes();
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
        } else if (this.activeTab() === 'features') {
          this.loadPromoCodes();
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
        ? '💳 Payments are now ENABLED. Public pricing cards are visible and new signups are auto-approved.'
        : '🆓 Payments are now OFF. Public pricing is hidden and free-mode approval rules apply.'
    );
  }

  toggleRequireApprovalWhenFree(): void {
    if (this.isSavingConfig()) return;
    const next = !this.requireApprovalWhenFree();
    this.savePlatformConfig(
      { requireApprovalWhenFree: next },
      next
        ? '🛡️ Free-mode account approval gate is ON. New signups will wait for your approval before signing in.'
        : '🔓 Free-mode account approval gate is OFF. New signups can sign in immediately.'
    );
  }

  toggleTeacherSignupEnabled(): void {
    if (this.isSavingConfig()) return;
    const next = !this.teacherSignupEnabled();
    this.savePlatformConfig(
      { teacherSignupEnabled: next },
      next
        ? '👩‍🏫 Public Teacher Sign-Up is now ON (visible on Landing Page & Sign-Up form).'
        : '🔒 Public Teacher Sign-Up is now HIDDEN (invite-only via Admin Console).'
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

  isFamilyEntitled(fam: AdminFamilyRow): boolean {
    if (fam.role === 'owner' || fam.role === 'admin') return true;
    const sub = fam.subscription;
    if (!sub) return false;
    const isComped = sub.planTier !== 'free_trial' && sub.status === 'active';
    const hasStripe = Boolean(sub.hasStripeSubscription) && (sub.status === 'active' || sub.status === 'trialing');
    return isComped || hasStripe;
  }

  toggleFamilyCompedAccess(fam: AdminFamilyRow): void {
    if (this.updatingSubId()) return;
    const currentlyFreeOrEntitled = this.isFamilyEntitled(fam);
    const nextComped = !currentlyFreeOrEntitled;
    this.updatingSubId.set(fam.parentId);
    this.errorMessage.set(null);
    this.noticeMessage.set(null);

    this.adminService.setFamilyCompedAccess(fam.parentId, nextComped).subscribe({
      next: (res) => {
        this.updatingSubId.set(null);
        this.overview.update((curr) =>
          curr
            ? {
                ...curr,
                families: curr.families.map((f) =>
                  f.parentId === fam.parentId ? { ...f, subscription: res.subscription } : f
                ),
              }
            : curr
        );
        this.noticeMessage.set(
          nextComped
            ? `🎁 Granted free Family Pro access to ${fam.name} (${fam.email}) — they will bypass /subscribe.`
            : `🔒 Revoked free access for ${fam.name} (${fam.email}) — they will be asked to subscribe on next login.`
        );
      },
      error: (err) => {
        this.updatingSubId.set(null);
        this.errorMessage.set(err?.error?.error || 'Could not update family subscription access.');
      },
    });
  }

  // =========================================================================
  // Stripe Promo & VIP Discount Codes
  // =========================================================================

  loadPromoCodes(): void {
    this.isLoadingPromos.set(true);
    this.adminService.getPromoCodes().subscribe({
      next: (res) => {
        this.isLoadingPromos.set(false);
        this.promoCodes.set(res.promoCodes || []);
      },
      error: (err) => {
        this.isLoadingPromos.set(false);
        this.errorMessage.set(err?.error?.error || 'Could not load Stripe promo codes.');
      },
    });
  }

  createPromoCode(): void {
    const code = this.newPromoCode().trim().toUpperCase();
    if (!code) {
      this.errorMessage.set('Enter a promo code name first (for example: FAMILYFREE).');
      return;
    }
    const rawMaxUses = this.newPromoMaxUses();
    const parsedMaxUses =
      typeof rawMaxUses === 'number'
        ? rawMaxUses
        : typeof rawMaxUses === 'string' && rawMaxUses.trim() !== ''
          ? Number(rawMaxUses.trim())
          : null;
    const maxRedemptions =
      parsedMaxUses !== null && Number.isFinite(parsedMaxUses) && parsedMaxUses > 0
        ? Math.floor(parsedMaxUses)
        : null;

    this.isCreatingPromo.set(true);
    this.errorMessage.set(null);
    this.noticeMessage.set(null);

    this.adminService
      .createPromoCode({
        code,
        percentOff: Number(this.newPromoPercent()) || 100,
        duration: this.newPromoDuration(),
        durationInMonths: this.newPromoDuration() === 'repeating' ? Number(this.newPromoMonths()) || 3 : null,
        maxRedemptions,
      })
      .subscribe({
        next: (res) => {
          this.isCreatingPromo.set(false);
          this.promoCodes.update((list) => [res.promoCode, ...list]);
          this.newPromoCode.set('');
          this.newPromoMaxUses.set(null);
          this.noticeMessage.set(
            `🎟️ Created promo code "${res.promoCode.code}" (${res.promoCode.summary}). Share it directly or copy its invite link!`
          );
        },
        error: (err) => {
          this.isCreatingPromo.set(false);
          this.errorMessage.set(err?.error?.error || 'Could not create Stripe promo code.');
        },
      });
  }

  deactivatePromoCode(promo: PromoCodeInfo): void {
    if (this.deactivatingPromoId()) return;
    this.deactivatingPromoId.set(promo.id);
    this.errorMessage.set(null);
    this.adminService.deactivatePromoCode(promo.id).subscribe({
      next: (res) => {
        this.deactivatingPromoId.set(null);
        this.promoCodes.update((list) =>
          list.map((item) => (item.id === promo.id ? res.promoCode : item))
        );
        this.noticeMessage.set(`🚫 Deactivated promo code "${promo.code}".`);
      },
      error: (err) => {
        this.deactivatingPromoId.set(null);
        this.errorMessage.set(err?.error?.error || 'Could not deactivate promo code.');
      },
    });
  }

  copyPromoCode(code: string, asLink = false): void {
    const text = asLink
      ? `${window.location.origin}/subscribe?promo=${encodeURIComponent(code)}`
      : code;
    navigator.clipboard?.writeText(text).then(
      () =>
        this.noticeMessage.set(
          asLink
            ? `🔗 Copied direct invite link for "${code}" to clipboard!`
            : `📋 Copied promo code "${code}" to clipboard!`
        ),
      () => this.noticeMessage.set(`Share this ${asLink ? 'link' : 'code'}: ${text}`)
    );
  }

  toggleModuleEnabled(def: ModuleDefinition): void {
    if (this.isSavingConfig()) return;
    const nextEnabled = !this.isModuleEnabled(def.key);
    const notice =
      def.key === 'ai_hifz_recitation_check'
        ? nextEnabled
          ? '🤖 Shown "Check My Recitation (AI)" button in Daily Hifz Memorization.'
          : '🙈 Hidden "Check My Recitation (AI)" button in Daily Hifz Memorization.'
        : nextEnabled
          ? `✅ Enabled ${def.label}.`
          : `⏸️ Disabled ${def.label} for non-admin families.`;
    this.savePlatformConfig(
      { modules: { [def.key]: { enabled: nextEnabled } } },
      notice
    );
  }

  toggleHifzRecitationCheck(): void {
    if (this.isSavingConfig()) return;
    const nextEnabled = !this.isModuleEnabled('ai_hifz_recitation_check');
    this.savePlatformConfig(
      { modules: { ai_hifz_recitation_check: { enabled: nextEnabled } } },
      nextEnabled
        ? '🤖 Shown "Check My Recitation (AI)" button in Daily Hifz Memorization.'
        : '🙈 Hidden "Check My Recitation (AI)" button in Daily Hifz Memorization.'
    );
  }

  setIslamicAccessMode(mode: 'self_opt_in' | 'admin_only'): void {
    if (this.isSavingConfig() || this.islamicAccessMode() === mode) return;
    this.savePlatformConfig(
      { islamicAccessMode: mode },
      mode === 'admin_only'
        ? '🛡️ Islamic Studies set to Admin Invite Only — hidden from signup & Parent Dashboard; enable per family in Families & Access.'
        : '🙋 Islamic Studies set to Family Opt-In — families can opt in at signup or in their Parent Dashboard (default OFF).'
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
      requireApprovalWhenFree?: boolean;
      teacherSignupEnabled?: boolean;
      islamicAccessMode?: 'self_opt_in' | 'admin_only';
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
        this.previewFamily.set(family);
        this.previewFamilyName.set(family.name);
        this.previewSubject.set(res.subject);
        this.previewHtml.set(this.sanitizer.bypassSecurityTrustHtml(res.html));
        this.previewViewport.set('desktop');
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
              this.previewFamily.set(family);
              this.previewFamilyName.set(family.name);
              this.previewSubject.set(res.subject);
              this.previewHtml.set(this.sanitizer.bypassSecurityTrustHtml(res.html));
              this.previewViewport.set('desktop');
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

  toggleFamilyIslamicAccess(family: AdminFamilyRow): void {
    if (this.updatingIslamicId() !== null) return;
    const nextEnabled = !family.islamicStudiesEnabled;
    this.updatingIslamicId.set(family.parentId);
    this.errorMessage.set(null);
    this.noticeMessage.set(null);

    this.adminService.setFamilyIslamicAccess(family.parentId, nextEnabled).subscribe({
      next: () => {
        this.updatingIslamicId.set(null);
        this.overview.update((curr) =>
          curr
            ? {
                ...curr,
                families: curr.families.map((f) =>
                  f.parentId === family.parentId
                    ? { ...f, islamicStudiesEnabled: nextEnabled }
                    : f
                ),
              }
            : curr
        );
        this.noticeMessage.set(
          nextEnabled
            ? `🌙 Enabled Islamic Studies for ${family.name}.`
            : `Hid Islamic Studies for ${family.name}.`
        );
      },
      error: (err) => {
        this.updatingIslamicId.set(null);
        this.errorMessage.set(
          err?.error?.error || 'Could not update family Islamic Studies access.'
        );
      },
    });
  }

  createTeacherAccount(): void {
    const name = this.newTeacherName().trim();
    const email = this.newTeacherEmail().trim();
    const password = this.newTeacherPassword();
    const pinCode = this.newTeacherPin().trim();
    const classroomName = this.newTeacherClassroom().trim();

    if (!name || !email || password.length < 6) {
      this.errorMessage.set('Enter teacher name, valid email, and a password (6+ characters).');
      return;
    }
    if (!/^\d{4}$/.test(pinCode)) {
      this.errorMessage.set('Teacher PIN must be exactly 4 digits.');
      return;
    }
    if (this.isCreatingTeacher()) return;

    this.isCreatingTeacher.set(true);
    this.errorMessage.set(null);
    this.noticeMessage.set(null);

    this.adminService
      .createTeacher({
        name,
        email,
        password,
        pinCode,
        classroomName: classroomName || undefined,
        compedAccess: this.newTeacherComped(),
      })
      .subscribe({
        next: (res) => {
          this.isCreatingTeacher.set(false);
          this.newTeacherName.set('');
          this.newTeacherEmail.set('');
          this.newTeacherPassword.set('');
          this.newTeacherPin.set('1234');
          this.newTeacherClassroom.set('');
          this.showAddTeacherForm.set(false);
          this.noticeMessage.set(
            `👩‍🏫 Created Teacher account for ${res.teacher.name} (${res.teacher.email}). They can sign in right away and add up to 35 students!`
          );
          this.loadOverview();
        },
        error: (err) => {
          this.isCreatingTeacher.set(false);
          this.errorMessage.set(err?.error?.error || 'Could not create teacher account.');
        },
      });
  }

  changeUserRole(family: AdminFamilyRow, nextRole: 'parent' | 'teacher' | 'admin'): void {
    if (family.role === 'owner' || family.role === nextRole || this.updatingRoleId() !== null) return;
    if ((nextRole === 'admin' || family.role === 'admin') && !this.isOwner()) return;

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
        const label =
          nextRole === 'admin' ? '🛡️ Admin' : nextRole === 'teacher' ? '👩‍🏫 Teacher' : '👨‍👩‍👧 Parent';
        this.noticeMessage.set(`Updated ${family.name} to ${label} role.`);
      },
      error: (err) => {
        this.updatingRoleId.set(null);
        this.errorMessage.set(err?.error?.error || 'Could not update account role.');
      },
    });
  }

  toggleAdminRole(family: AdminFamilyRow): void {
    const nextRole = family.role === 'admin' ? 'parent' : 'admin';
    this.changeUserRole(family, nextRole);
  }

  setFamilyApproval(family: AdminFamilyRow, status: ApprovalStatus): void {
    if (this.updatingApprovalId() !== null) return;
    this.updatingApprovalId.set(family.parentId);
    this.errorMessage.set(null);
    this.noticeMessage.set(null);

    this.adminService.updateFamilyApproval(family.parentId, status).subscribe({
      next: () => {
        this.updatingApprovalId.set(null);
        this.noticeMessage.set(
          status === 'approved'
            ? `✅ Approved ${family.name} (${family.email}). They can now sign in and use Tutor Balal.`
            : status === 'rejected'
              ? `🚫 Rejected ${family.name} (${family.email}). Access is blocked.`
              : `⏳ Moved ${family.name} back to Pending Approval.`
        );
        this.loadOverview();
      },
      error: (err) => {
        this.updatingApprovalId.set(null);
        this.errorMessage.set(err?.error?.error || 'Could not update account approval status.');
      },
    });
  }

  deleteSpamFamily(family: AdminFamilyRow): void {
    if (!this.isOwner() || family.role === 'owner' || this.deletingFamilyId() !== null) return;
    if (
      typeof window !== 'undefined' &&
      !window.confirm(
        `Permanently delete ${family.name} (${family.email}) and any child profiles? This cannot be undone.`
      )
    ) {
      return;
    }

    this.deletingFamilyId.set(family.parentId);
    this.errorMessage.set(null);
    this.noticeMessage.set(null);

    this.adminService.deleteFamily(family.parentId).subscribe({
      next: () => {
        this.deletingFamilyId.set(null);
        this.noticeMessage.set(`🗑️ Deleted account ${family.name} (${family.email}).`);
        this.loadOverview();
      },
      error: (err) => {
        this.deletingFamilyId.set(null);
        this.errorMessage.set(err?.error?.error || 'Could not delete account.');
      },
    });
  }

  segmentPct(count: number): number {
    const total = this.engagement().totalSignups;
    return total > 0 ? Math.round((count / total) * 100) : 0;
  }

  formatRelativeTime(iso?: string | null): string {
    if (!iso) return 'Never';
    const ms = new Date(iso).getTime();
    if (!Number.isFinite(ms)) return 'Never';
    const diffMin = Math.max(0, Math.floor((Date.now() - ms) / 60_000));
    if (diffMin < 2) return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    const diffDay = Math.floor(diffHr / 24);
    if (diffDay < 30) return `${diffDay}d ago`;
    const diffMo = Math.floor(diffDay / 30);
    return `${diffMo}mo ago`;
  }

  segmentLabel(family: AdminFamilyRow): string {
    switch (family.activitySegment) {
      case 'pending':
        return '⏳ Pending Approval';
      case 'rejected':
        return '🚫 Rejected';
      case 'active':
        return '🟢 Active (7d)';
      case 'cooling':
        return '🟡 Cooling Off';
      default:
        return family.neverStarted ? '⚪ Never Started' : '⚪ Dormant 30d+';
    }
  }

  sendTestEmailToMe(): void {
    if (this.isSendingTestEmail()) return;
    this.isSendingTestEmail.set(true);
    this.errorMessage.set(null);
    this.noticeMessage.set(null);

    this.adminService.sendAdminTestEmail().subscribe({
      next: (res) => {
        this.isSendingTestEmail.set(false);
        if (res.status === 'sent') {
          this.noticeMessage.set(
            `✅ Live test email sent to ${res.to} via ${res.provider.toUpperCase()}! Check your inbox.`
          );
        } else {
          this.noticeMessage.set(
            res.note ||
              `🧪 Preview mode only (${res.to}). Add EMAIL_PROVIDER=resend, RESEND_API_KEY, and EMAIL_FROM in Railway to deliver live emails.`
          );
        }
      },
      error: (err) => {
        this.isSendingTestEmail.set(false);
        this.errorMessage.set(
          err?.error?.error || 'Test email failed. Check Error Logs for Resend/SMTP details.'
        );
      },
    });
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.showPreview()) {
      this.closePreview();
    }
  }

  closePreview(): void {
    this.showPreview.set(false);
  }
}
