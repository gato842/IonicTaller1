import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

import { environment } from '../../environments/environment';
import { SessionStore } from './session.store';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const session = inject(SessionStore);
  const router = inject(Router);
  const isApiRequest = targetsApi(request.url);
  const publicAuthRequest = isApiRequest && isLoginRequest(request.url);
  const token = isApiRequest && !publicAuthRequest ? session.getToken() : null;

  const authenticatedRequest =
    token
      ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
      : request;

  return next(authenticatedRequest).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        if (isApiRequest && !publicAuthRequest) {
          session.clear();
          void router.navigate(['/home'], {
            queryParams: { sessionExpired: '1' },
            replaceUrl: true,
          });
        }
      }
      return throwError(() => error);
    }),
  );
};

function targetsApi(url: string): boolean {
  try {
    const apiUrl = new URL(environment.apiUrl);
    const requestUrl = new URL(url, apiUrl);
    const basePath = apiUrl.pathname.replace(/\/+$/, '');
    return requestUrl.origin === apiUrl.origin &&
      (basePath === '' || requestUrl.pathname === basePath || requestUrl.pathname.startsWith(`${basePath}/`));
  } catch {
    return false;
  }
}

function isLoginRequest(url: string): boolean {
  try {
    const requestUrl = new URL(url, environment.apiUrl);
    return requestUrl.pathname.replace(/\/+$/, '').endsWith('/auth/login');
  } catch {
    return false;
  }
}
