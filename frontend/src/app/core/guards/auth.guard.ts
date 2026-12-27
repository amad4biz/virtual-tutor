import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { forkJoin, map } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { DashboardService } from '../services/dashboard.service';
import { PlatformConfigService } from '../services/platform-config.service';

export const authGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isAuthenticated()) {
    return true;
  }
  return router.createUrlTree(['/auth']);
};

export const guestGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (!authService.isAuthenticated()) {
    return true;
  }
  return router.createUrlTree(['/profiles']);
};

export const landingGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (!authService.isAuthenticated()) {
    return true;
  }
  return router.createUrlTree(['/profiles']);
};

export const requireChildGuard: CanActivateFn = () => {
  const dashboardService = inject(DashboardService);
  const router = inject(Router);

  if (dashboardService.students().length > 0) {
    return true;
  }
  if (dashboardService.studentsLoaded()) {
    return router.createUrlTree(['/profiles']);
  }
  return dashboardService.loadStudents().pipe(
    map((list) => (list.length > 0 ? true : router.createUrlTree(['/profiles'])))
  );
};

export const adminGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (!authService.isAuthenticated()) {
    return router.createUrlTree(['/admin/login']);
  }
  const role = authService.parent()?.role;
  if (role === 'owner' || role === 'admin') {
    return true;
  }
  return router.createUrlTree(['/profiles']);
};

export const subscriptionGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const configService = inject(PlatformConfigService);
  const router = inject(Router);

  const role = authService.parent()?.role;
  if (role === 'owner' || role === 'admin') {
    return true;
  }

  return configService.ensureBillingStatus().pipe(
    map((status) => {
      if (status?.requiresCheckout) {
        return router.createUrlTree(['/subscribe']);
      }
      return true;
    })
  );
};

export function featureRouteGuard(moduleKey: string): CanActivateFn {
  return () => {
    const authService = inject(AuthService);
    const configService = inject(PlatformConfigService);
    const router = inject(Router);

    const role = authService.parent()?.role;
    if (role === 'owner' || role === 'admin') {
      return true;
    }

    if (moduleKey === 'islamic_studies' && !authService.parent()?.islamicStudiesEnabled) {
      return router.createUrlTree(['/profiles']);
    }

    if (moduleKey === 'coding' && !authService.parent()?.codingEnabled) {
      return router.createUrlTree(['/profiles']);
    }

    return forkJoin([
      configService.ensureConfigLoaded(),
      configService.ensureBillingStatus(),
    ]).pipe(
      map(([, billingStatus]) => {
        if (billingStatus?.requiresCheckout) {
          return router.createUrlTree(['/subscribe']);
        }
        const reason = configService.getLockReason(moduleKey, role);
        if (!reason) {
          return true;
        }
        if (reason === 'paid') {
          return router.createUrlTree(['/subscribe']);
        }
        return router.createUrlTree(['/locked', moduleKey], { queryParams: { reason } });
      })
    );
  };
}
