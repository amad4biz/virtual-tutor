import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import {
  AdminFamilyRow,
  AdminOverviewResponse,
  EmailUpdateFrequency,
} from '../../core/models/tutor.models';
import { AdminService } from '../../core/services/admin.service';
import { AuthService } from '../../core/services/auth.service';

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
  private readonly sanitizer = inject(DomSanitizer);

  readonly parent = this.authService.parent;
  readonly overview = signal<AdminOverviewResponse | null>(null);
  readonly isLoading = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly noticeMessage = signal<string | null>(null);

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
  readonly globalEmailEnabled = computed<boolean>(
    () => Boolean(this.overview()?.globalEmailSettings.emailSendingEnabled)
  );
  readonly schedulerEnabled = computed<boolean>(
    () => Boolean(this.overview()?.globalEmailSettings.emailSchedulerEnabled)
  );

  ngOnInit(): void {
    this.loadOverview();
  }

  loadOverview(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.adminService.getOverview().subscribe({
      next: (data) => {
        this.isLoading.set(false);
        this.overview.set(data);
        this.maxManualPerDay.set(data.globalEmailSettings.maxManualPerDay);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.errorMessage.set(
          err?.error?.error || 'Could not load Admin Console. Make sure you have Owner or Admin access.'
        );
      },
    });
  }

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

  toggleFamilyEmail(family: AdminFamilyRow): void {
    if (this.busyFamilyId() === family.parentId) return;
    const nextEnabled = !family.emailPreferences.enabled;
    const nextFreq: EmailUpdateFrequency = nextEnabled
      ? family.emailPreferences.frequency === 'off'
        ? 'weekly'
        : family.emailPreferences.frequency
      : 'off';

    this.updateFamilyEmail(family, {
      enabled: nextEnabled,
      frequency: nextFreq,
    });
  }

  changeFamilyFrequency(family: AdminFamilyRow, frequency: EmailUpdateFrequency): void {
    this.updateFamilyEmail(family, {
      enabled: frequency !== 'off',
      frequency,
    });
  }

  private updateFamilyEmail(
    family: AdminFamilyRow,
    patch: { enabled: boolean; frequency: EmailUpdateFrequency }
  ): void {
    this.busyFamilyId.set(family.parentId);
    this.errorMessage.set(null);
    this.noticeMessage.set(null);

    this.adminService
      .updateFamilyEmailPreferences(family.parentId, {
        ...family.emailPreferences,
        ...patch,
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
                `Preview generated for ${family.name}. Add RESEND_API_KEY in .env to deliver live emails.`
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
