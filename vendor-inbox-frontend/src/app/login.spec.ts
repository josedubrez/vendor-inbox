import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from './core/auth.service';
import { Login } from './login';

function setup(login: ReturnType<typeof vi.fn>, sessionExpired?: string) {
  TestBed.configureTestingModule({
    imports: [Login],
    providers: [provideRouter([]), { provide: AuthService, useValue: { login } }],
  });
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  const fixture = TestBed.createComponent(Login);
  if (sessionExpired) {
    fixture.componentRef.setInput('sessionExpired', sessionExpired);
  }
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const type = (selector: string, value: string) => {
    const input = el.querySelector(selector) as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };
  const submit = () => {
    fixture.detectChanges();
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  };
  return { fixture, el, navigate, type, submit };
}

describe('Login', () => {
  it('shows the title and the three demo accounts', () => {
    const { el } = setup(vi.fn());
    expect(el.querySelector('h1')?.textContent).toContain('Ingresá a tu cuenta');
    const text = el.textContent ?? '';
    expect(text).toContain('admin@vendorinbox.local');
    expect(text).toContain('analyst@vendorinbox.local');
    expect(text).toContain('viewer@vendorinbox.local');
    expect(text).toContain('VendorInbox#2026');
  });

  it('goes to the inbox after a successful login', () => {
    const login = vi.fn(() => of({ email: 'a', displayName: 'A', role: 'ADMIN' }));
    const { navigate, type, submit } = setup(login);
    type('input[name=email]', 'admin@vendorinbox.local');
    type('input[name=password]', 'VendorInbox#2026');
    submit();
    expect(login).toHaveBeenCalledWith({ email: 'admin@vendorinbox.local', password: 'VendorInbox#2026' });
    expect(navigate).toHaveBeenCalledWith('/');
  });

  it('shows one generic error when the login fails and does not navigate', () => {
    const login = vi.fn(() => throwError(() => new HttpErrorResponse({ status: 401 })));
    const { el, navigate, type, submit } = setup(login);
    type('input[name=email]', 'admin@vendorinbox.local');
    type('input[name=password]', 'wrong');
    submit();
    const alert = el.querySelector('[role=alert]');
    expect(alert?.textContent).toContain('El correo o la contraseña no son correctos.');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('does not call the server with an empty form', () => {
    const login = vi.fn();
    const { el, submit } = setup(login);
    submit();
    expect(login).not.toHaveBeenCalled();
    expect((el.querySelector('button[type=submit]') as HTMLButtonElement).disabled).toBe(true);
  });

  it('fills the form with a demo account', () => {
    const { fixture, el } = setup(vi.fn());
    const button = Array.from(el.querySelectorAll('li button')).find((b) =>
      (b.closest('li')?.textContent ?? '').includes('viewer@vendorinbox.local'),
    ) as HTMLButtonElement;
    button.click();
    fixture.detectChanges();
    expect((el.querySelector('input[name=email]') as HTMLInputElement).value).toBe('viewer@vendorinbox.local');
    expect((el.querySelector('input[name=password]') as HTMLInputElement).value).toBe('VendorInbox#2026');
  });

  it('toggles the password visibility', () => {
    const { fixture, el } = setup(vi.fn());
    const password = el.querySelector('input[name=password]') as HTMLInputElement;
    expect(password.type).toBe('password');
    (el.querySelector('button[aria-label="Mostrar contraseña"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(password.type).toBe('text');
  });

  it('warns when the session expired and not otherwise', () => {
    expect(setup(vi.fn(), '1').el.querySelector('[role=status]')?.textContent).toContain('Tu sesión venció');
    TestBed.resetTestingModule();
    expect(setup(vi.fn()).el.querySelector('[role=status]')).toBeNull();
  });
});
