import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthUser } from '../api.models';
import { AuthService } from './auth.service';

const analyst: AuthUser = { email: 'analyst@vendorinbox.local', displayName: 'Analista', role: 'ANALYST' };

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('starts without a user', () => {
    expect(service.user()).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
    expect(service.canSubmit()).toBe(false);
  });

  it('logs in, keeps the user and ignores the token in the response body', () => {
    let result: AuthUser | undefined;
    service.login({ email: analyst.email, password: 'x' }).subscribe((u) => (result = u));
    const req = http.expectOne({ method: 'POST', url: '/api/auth/login' });
    expect(req.request.body).toEqual({ email: analyst.email, password: 'x' });
    req.flush({ tokenType: 'Bearer', accessToken: 'secret-token', expiresInSeconds: 3600, user: analyst });
    expect(result).toEqual(analyst);
    expect(service.user()).toEqual(analyst);
    expect(service.isAuthenticated()).toBe(true);
    expect(JSON.stringify(localStorage)).not.toContain('secret-token');
    expect(JSON.stringify(sessionStorage)).not.toContain('secret-token');
  });

  it('keeps no user when the login fails', () => {
    let failed = false;
    service.login({ email: 'a', password: 'b' }).subscribe({ error: () => (failed = true) });
    http.expectOne('/api/auth/login').flush({ status: 401 }, { status: 401, statusText: 'Unauthorized' });
    expect(failed).toBe(true);
    expect(service.user()).toBeNull();
  });

  it('lets ADMIN and ANALYST submit but not VIEWER', () => {
    const login = (role: AuthUser['role']) => {
      service.login({ email: 'e', password: 'p' }).subscribe();
      http.expectOne('/api/auth/login').flush({ user: { ...analyst, role } });
    };
    login('ADMIN');
    expect(service.canSubmit()).toBe(true);
    login('ANALYST');
    expect(service.canSubmit()).toBe(true);
    login('VIEWER');
    expect(service.canSubmit()).toBe(false);
  });

  it('restores the session from the server', async () => {
    const done = service.restore();
    http.expectOne({ method: 'GET', url: '/api/auth/me' }).flush(analyst);
    await done;
    expect(service.user()).toEqual(analyst);
  });

  it('stays logged out when there is no session to restore', async () => {
    const done = service.restore();
    http.expectOne('/api/auth/me').flush({ status: 401 }, { status: 401, statusText: 'Unauthorized' });
    await done;
    expect(service.user()).toBeNull();
  });

  it('logs out on the server and clears the user even when the call fails', () => {
    service.login({ email: 'e', password: 'p' }).subscribe();
    http.expectOne('/api/auth/login').flush({ user: analyst });
    let completed = false;
    service.logout().subscribe(() => (completed = true));
    http.expectOne({ method: 'POST', url: '/api/auth/logout' }).flush(null, { status: 500, statusText: 'Error' });
    expect(completed).toBe(true);
    expect(service.user()).toBeNull();
  });
});
