// import { ActivatedRouteSnapshot, CanActivateFn, Router, RouterStateSnapshot } from '@angular/router';
// import { inject } from '@angular/core';
// import { AuthService } from '../services/authr/auth.service';
// import { map } from 'rxjs';

// // export const canActivateAdminGuard: CanActivateFn = (route, state) => {
 
// // };
// export const canActivateAdminGuard: CanActivateFn = (
//   route: ActivatedRouteSnapshot,
//   state: RouterStateSnapshot
// ) => {
//  const authService = inject(AuthService);
//   const router = inject(Router);
//   return authService.currentUser.pipe(
//     map(user => {
//       if (user && user.role === 'admin') {
//         return true;
//       } else {
//         authService.logout();
//         return router.createUrlTree(['/login']);
//       }
//     })
//   );
// };
import { inject } from '@angular/core';
import {
  CanActivateFn,
  ActivatedRouteSnapshot,
  RouterStateSnapshot,
  Router,
} from '@angular/router';

import { ToastrService } from 'ngx-toastr';
import { AuthService } from '../services/authr/auth.service';
import { currentUser } from '../constants/apiConstants';

export const canActivateAdminGuard: CanActivateFn = (
  route: ActivatedRouteSnapshot,
  state: RouterStateSnapshot
) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const user = authService.getCurrentUser();

  // No session at all → go to login
  if (!user) {
    return router.createUrlTree(['/login']);
  }

  // Logged in with Admin role → allow
  if (user.roles?.includes('Admin')) {
    return true;
  }

  // Logged in but role is stale (e.g. coach promoted to admin but token
  // not refreshed). Do NOT log them out and do NOT show a disruptive
  // warning — silently redirect to home so existing notifications still
  // work normally.
  return router.createUrlTree(['/']);
};
