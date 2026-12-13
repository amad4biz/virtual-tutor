import { Injectable, computed, inject, signal } from '@angular/core';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';
import { filter } from 'rxjs';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}

const DISMISS_STORAGE_KEY = 'tutor_balal_pwa_install_dismissed_until';
const INSTALLED_STORAGE_KEY = 'tutor_balal_pwa_installed';
const DISMISS_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const UPDATE_CHECK_THROTTLE_MS = 5 * 60 * 1000; // 5 minutes

interface RelatedInstalledApp {
  platform?: string;
  url?: string;
  id?: string;
}

@Injectable({ providedIn: 'root' })
export class PwaService {
  private readonly swUpdate = inject(SwUpdate, { optional: true });

  private deferredPrompt: BeforeInstallPromptEvent | null = null;
  private lastUpdateCheckAt = 0;

  private readonly hasDeferredPrompt = signal<boolean>(false);
  private readonly installDismissed = signal<boolean>(this.readDismissedState());
  private readonly alreadyInstalled = signal<boolean>(this.readInstalledState());
  private readonly isPreviewHost = signal<boolean>(this.detectPreviewHost());
  private readonly updateDismissed = signal<boolean>(false);

  readonly isStandalone = signal<boolean>(this.detectStandalone());
  readonly isIosSafari = signal<boolean>(this.detectIosSafari());
  readonly isOffline = signal<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  readonly updateAvailable = signal<boolean>(false);
  readonly installing = signal<boolean>(false);

  readonly canPromptNativeInstall = computed<boolean>(
    () =>
      !this.isStandalone() &&
      !this.alreadyInstalled() &&
      !this.isPreviewHost() &&
      !this.installDismissed() &&
      this.hasDeferredPrompt()
  );

  readonly showIosInstallHint = computed<boolean>(
    () =>
      !this.isStandalone() &&
      !this.alreadyInstalled() &&
      !this.isPreviewHost() &&
      !this.installDismissed() &&
      !this.hasDeferredPrompt() &&
      this.isIosSafari()
  );

  readonly showInstallBanner = computed<boolean>(
    () => this.canPromptNativeInstall() || this.showIosInstallHint()
  );

  readonly showUpdateBanner = computed<boolean>(
    () => this.updateAvailable() && !this.updateDismissed()
  );

  constructor() {
    if (typeof window === 'undefined') {
      return;
    }

    if (this.isStandalone()) {
      this.markInstalled();
    }

    this.bindNetworkListeners();
    this.bindInstallListeners();
    this.bindServiceWorkerUpdates();
    void this.detectInstalledRelatedApps();
  }

  async promptInstall(): Promise<boolean> {
    if (!this.deferredPrompt) {
      return false;
    }
    this.installing.set(true);
    try {
      await this.deferredPrompt.prompt();
      const choice = await this.deferredPrompt.userChoice;
      this.deferredPrompt = null;
      this.hasDeferredPrompt.set(false);
      if (choice.outcome === 'accepted') {
        this.isStandalone.set(true);
        this.markInstalled();
        return true;
      }
      this.dismissInstallBanner();
      return false;
    } catch {
      this.deferredPrompt = null;
      this.hasDeferredPrompt.set(false);
      return false;
    } finally {
      this.installing.set(false);
    }
  }

  dismissInstallBanner(): void {
    this.installDismissed.set(true);
    try {
      localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now() + DISMISS_TTL_MS));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }

  dismissUpdateBanner(): void {
    this.updateDismissed.set(true);
  }

  async applyUpdate(): Promise<void> {
    try {
      if (this.swUpdate?.isEnabled) {
        await this.swUpdate.activateUpdate();
      }
    } catch {
      // Fallback to direct reload below
    }
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  }

  private bindNetworkListeners(): void {
    window.addEventListener('online', () => this.isOffline.set(false));
    window.addEventListener('offline', () => this.isOffline.set(true));
  }

  private bindInstallListeners(): void {
    window.addEventListener('beforeinstallprompt', (event: Event) => {
      event.preventDefault();
      this.deferredPrompt = event as BeforeInstallPromptEvent;
      this.hasDeferredPrompt.set(true);
    });

    window.addEventListener('appinstalled', () => {
      this.deferredPrompt = null;
      this.hasDeferredPrompt.set(false);
      this.isStandalone.set(true);
      this.markInstalled();
    });

    const mql = window.matchMedia?.('(display-mode: standalone)');
    if (mql?.addEventListener) {
      mql.addEventListener('change', (ev) => {
        if (ev.matches) {
          this.isStandalone.set(true);
          this.markInstalled();
        }
      });
    }
  }

  private async detectInstalledRelatedApps(): Promise<void> {
    try {
      const nav = navigator as Navigator & {
        getInstalledRelatedApps?: () => Promise<RelatedInstalledApp[]>;
      };
      if (typeof nav.getInstalledRelatedApps !== 'function') {
        return;
      }
      const related = await nav.getInstalledRelatedApps();
      if (Array.isArray(related) && related.length > 0) {
        this.markInstalled();
      }
    } catch {
      // Unsupported browser or restricted context
    }
  }

  private markInstalled(): void {
    this.alreadyInstalled.set(true);
    try {
      localStorage.setItem(INSTALLED_STORAGE_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  }

  private readInstalledState(): boolean {
    try {
      return localStorage.getItem(INSTALLED_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }

  private detectPreviewHost(): boolean {
    if (typeof window === 'undefined') {
      return false;
    }
    const host = (window.location.hostname || '').toLowerCase();
    return host.endsWith('.pages.dev');
  }

  private bindServiceWorkerUpdates(): void {
    if (!this.swUpdate || !this.swUpdate.isEnabled) {
      return;
    }

    this.swUpdate.versionUpdates
      .pipe(filter((ev): ev is VersionReadyEvent => ev.type === 'VERSION_READY'))
      .subscribe(() => {
        this.updateDismissed.set(false);
        this.updateAvailable.set(true);
      });

    this.swUpdate.unrecoverable.subscribe(() => {
      this.updateDismissed.set(false);
      this.updateAvailable.set(true);
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') {
        return;
      }
      const now = Date.now();
      if (now - this.lastUpdateCheckAt < UPDATE_CHECK_THROTTLE_MS) {
        return;
      }
      this.lastUpdateCheckAt = now;
      this.swUpdate?.checkForUpdate().catch(() => {});
    });
  }

  private detectStandalone(): boolean {
    if (typeof window === 'undefined') {
      return false;
    }
    const navStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    const displayStandalone = window.matchMedia?.('(display-mode: standalone)').matches === true;
    return navStandalone || displayStandalone;
  }

  private detectIosSafari(): boolean {
    if (typeof navigator === 'undefined') {
      return false;
    }
    const ua = navigator.userAgent || '';
    const isIosDevice =
      /iPhone|iPad|iPod/i.test(ua) ||
      (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1);
    const isOtherIosBrowser = /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(ua);
    const isSafari = /Safari/i.test(ua) && !isOtherIosBrowser;
    return isIosDevice && isSafari;
  }

  private readDismissedState(): boolean {
    try {
      const raw = localStorage.getItem(DISMISS_STORAGE_KEY);
      if (!raw) return false;
      const until = Number(raw);
      if (Number.isFinite(until) && until > Date.now()) {
        return true;
      }
      localStorage.removeItem(DISMISS_STORAGE_KEY);
      return false;
    } catch {
      return false;
    }
  }
}
