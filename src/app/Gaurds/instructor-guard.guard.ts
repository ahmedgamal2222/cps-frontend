import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/authr/auth.service';

export const instructorGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const user = authService.getCurrentUser();

  // No session → go to login (no destructive logout)
  if (!user) {
    return router.createUrlTree(['/login']);
  }

  // Admin has full access (including coach-only pages)
  // Coach also allowed
  if (user.roles?.includes('Admin') || user.roles?.includes('Coach')) {
    return true;
  }

  // Authenticated but lacks privilege → silently redirect home.
  // Do NOT log out — session remains valid for other pages.
  return router.createUrlTree(['/']);
};
