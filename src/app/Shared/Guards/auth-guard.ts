import { inject, PLATFORM_ID } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { isPlatformBrowser } from '@angular/common';
import { AuthServices } from '../Services/Auth/auth-services';
export const authGuard: CanActivateFn = () => {
  const platform = inject(PLATFORM_ID);
  const router = inject(Router);
  const authService = inject(AuthServices);

  if (!isPlatformBrowser(platform)) {
    return true;
  }

  const token = localStorage.getItem('eToken');
  const userData = authService.getUserData();

  if (token && userData) {
    return true;
  }

  return router.createUrlTree(['/login']);
};



