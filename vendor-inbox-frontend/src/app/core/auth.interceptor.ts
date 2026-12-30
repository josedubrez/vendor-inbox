import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';

const API = '/api';
const AUTH_API = '/api/auth/';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(API)) {
    return next(req);
  }
  const auth = inject(AuthService);
  const router = inject(Router);
  const request = req.clone({ setHeaders: { 'X-Vendor-Inbox-Csrf': '1' }, withCredentials: true });
  return next(request).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401 && !req.url.startsWith(AUTH_API)) {
        auth.clear();
        router.navigate(['/login'], { queryParams: { sessionExpired: 1 } });
      }
      return throwError(() => error);
    }),
  );
};
