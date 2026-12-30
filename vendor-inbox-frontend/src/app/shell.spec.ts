import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AuthUser } from './api.models';
import { AuthService } from './core/auth.service';
import { Shell } from './shell';

function setup(user: AuthUser, logout = vi.fn(() => of(undefined))) {
  TestBed.configureTestingModule({
    imports: [Shell],
    providers: [provideRouter([]), { provide: AuthService, useValue: { user: signal(user).asReadonly(), logout } }],
  });
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  const fixture = TestBed.createComponent(Shell);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement, logout, navigate };
}

const button = (el: HTMLElement, text: string) =>
  Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes(text)) as HTMLButtonElement;

describe('Shell', () => {
  it('shows the user email and the role chip', () => {
    const { el } = setup({ email: 'analyst@vendorinbox.local', displayName: 'Analista', role: 'ANALYST' });
    expect(el.querySelector('[data-testid=user-email]')?.textContent).toContain('analyst@vendorinbox.local');
    expect(el.querySelector('[data-testid=role-chip]')?.textContent).toContain('Analista');
  });

  it('groups the navigation under Bandeja and Documentos', () => {
    const { el } = setup({ email: 'a@b.c', displayName: 'A', role: 'VIEWER' });
    const nav = el.querySelector('nav')?.textContent ?? '';
    expect(nav).toContain('Bandeja');
    expect(nav).toContain('Documentos');
  });

  it('logs out and goes to the login', () => {
    const { el, logout, navigate } = setup({ email: 'a@b.c', displayName: 'A', role: 'ADMIN' });
    button(el, 'Cerrar sesión').click();
    expect(logout).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/login');
  });

  it('toggles the theme', () => {
    document.documentElement.dataset['theme'] = 'dark';
    const { fixture, el } = setup({ email: 'a@b.c', displayName: 'A', role: 'ADMIN' });
    button(el, 'Tema claro').click();
    fixture.detectChanges();
    expect(document.documentElement.dataset['theme']).toBe('light');
    expect(button(el, 'Tema oscuro')).toBeTruthy();
  });

  it('opens the mobile drawer', () => {
    const { fixture, el } = setup({ email: 'a@b.c', displayName: 'A', role: 'ADMIN' });
    const aside = el.querySelector('aside') as HTMLElement;
    expect(aside.className).toContain('-translate-x-full');
    (el.querySelector('button[aria-label="Abrir el menú"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(aside.className).toContain('translate-x-0');
    expect(aside.className).not.toContain('-translate-x-full');
  });
});
