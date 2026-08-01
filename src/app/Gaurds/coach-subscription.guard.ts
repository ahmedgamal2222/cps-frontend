import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/authr/auth.service';

/**
 * Guard for coach-only pages that require an active subscription.
 * - Admin: always allowed
 * - Coach with active subscription: allowed
 * - Coach with expired/no subscription: redirect to /verify-subscription
 * - Non-coach authenticated user: redirect home
 * - Unauthenticated: redirect to /login
 */
export const coachSubscriptionGuard: CanActivateFn = () => {
    const authService = inject(AuthService);
    const router = inject(Router);

    const user = authService.getCurrentUser();

    if (!user) {
        return router.createUrlTree(['/login']);
    }

    // Admin passes through
    if (user.roles?.includes('Admin')) {
        return true;
    }

    // Must be a coach
    if (!user.roles?.includes('Coach')) {
        return router.createUrlTree(['/']);
    }

    // Check subscription from JWT token
    const isEnabled = user.isSubscriptionEnabled === true;
    const expiresAt = user.subscriptionExpiresAt ? new Date(user.subscriptionExpiresAt) : null;
    const isActive = isEnabled && !!expiresAt && expiresAt > new Date();

    if (!isActive) {
        return router.createUrlTree(['/verify-subscription']);
    }

    return true;
};
