import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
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
  return router.createUrlTree(['/math']);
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
  return router.createUrlTree(['/math']);
};

export function featureRouteGuard(moduleKey: string): CanActivateFn {
  return () => {
    const authService = inject(AuthService);
    const configService = inject(PlatformConfigService);
    const router = inject(Router);

    const role = authService.parent()?.role;
    const reason = configService.getLockReason(moduleKey, role);
    if (!reason) {
      return true;
    }
    return router.createUrlTree(['/locked', moduleKey], { queryParams: { reason } });
  };
}
