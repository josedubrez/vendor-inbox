import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { authGuard, loginGuard } from './auth.guard';
import { AuthService } from './auth.service';

function run(guard: typeof authGuard, authenticated: boolean) {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: AuthService, useValue: { isAuthenticated: () => authenticated } }],
  });
  return TestBed.runInInjectionContext(() => guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot));
}

describe('guards', () => {
  it('authGuard lets an authenticated user in', () => {
    expect(run(authGuard, true)).toBe(true);
  });

  it('authGuard sends an anonymous user to login', () => {
    const result = run(authGuard, false) as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(result)).toBe('/login');
  });

  it('loginGuard lets an anonymous user see the login', () => {
    expect(run(loginGuard, false)).toBe(true);
  });

  it('loginGuard sends an authenticated user to the root route', () => {
    const result = run(loginGuard, true) as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(result)).toBe('/');
  });
});
