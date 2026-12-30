import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

describe('authInterceptor', () => {
  let client: HttpClient;
  let http: HttpTestingController;
  let navigate: ReturnType<typeof vi.spyOn>;
  let auth: AuthService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting(), provideRouter([])],
    });
    client = TestBed.inject(HttpClient);
    http = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  afterEach(() => http.verify());

  it('adds the CSRF header to API calls', () => {
    client.get('/api/vendor-documents').subscribe();
    const req = http.expectOne('/api/vendor-documents');
    expect(req.request.headers.get('X-Vendor-Inbox-Csrf')).toBe('1');
    expect(req.request.withCredentials).toBe(true);
    req.flush([]);
  });

  it('adds the CSRF header to unsafe API calls', () => {
    client.post('/api/vendor-documents', {}).subscribe();
    const req = http.expectOne('/api/vendor-documents');
    expect(req.request.headers.get('X-Vendor-Inbox-Csrf')).toBe('1');
    req.flush({});
  });

  it('leaves other requests untouched', () => {
    client.get('/assets/data.json').subscribe();
    const req = http.expectOne('/assets/data.json');
    expect(req.request.headers.has('X-Vendor-Inbox-Csrf')).toBe(false);
    req.flush({});
  });

  it('clears the user and goes to login when an API call returns 401', () => {
    auth.login({ email: 'e', password: 'p' }).subscribe();
    http.expectOne('/api/auth/login').flush({ user: { email: 'e', displayName: 'E', role: 'VIEWER' } });
    expect(auth.isAuthenticated()).toBe(true);
    let failed = false;
    client.get('/api/vendor-documents').subscribe({ error: () => (failed = true) });
    http.expectOne('/api/vendor-documents').flush({ status: 401 }, { status: 401, statusText: 'Unauthorized' });
    expect(failed).toBe(true);
    expect(auth.isAuthenticated()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { sessionExpired: 1 } });
  });

  it('does not treat a failed login or session check as an expired session', () => {
    client.post('/api/auth/login', {}).subscribe({ error: () => undefined });
    http.expectOne('/api/auth/login').flush({ status: 401 }, { status: 401, statusText: 'Unauthorized' });
    client.get('/api/auth/me').subscribe({ error: () => undefined });
    http.expectOne('/api/auth/me').flush({ status: 401 }, { status: 401, statusText: 'Unauthorized' });
    expect(navigate).not.toHaveBeenCalled();
  });

  it('keeps other errors from touching the session', () => {
    client.get('/api/vendor-documents').subscribe({ error: () => undefined });
    http.expectOne('/api/vendor-documents').flush({}, { status: 403, statusText: 'Forbidden' });
    expect(navigate).not.toHaveBeenCalled();
  });
});
