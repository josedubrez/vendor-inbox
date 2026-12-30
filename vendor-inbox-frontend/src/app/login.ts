import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router } from '@angular/router';
import { ROLE_LABELS } from './badges';
import { AuthService } from './core/auth.service';
import { BrandMark } from './shared/brand-mark';

declare const ngDevMode: boolean | object | null;

const DEMO_PASSWORD = ngDevMode ? 'VendorInbox#2026' : '';

const DEMO_ACCOUNTS = ngDevMode
  ? [
      { email: 'admin@vendorinbox.local', role: 'ADMIN' },
      { email: 'analyst@vendorinbox.local', role: 'ANALYST' },
      { email: 'viewer@vendorinbox.local', role: 'VIEWER' },
    ]
  : [];

@Component({
  selector: 'app-login',
  imports: [BrandMark, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule, ReactiveFormsModule],
  template: `
    <main class="flex min-h-screen items-center justify-center bg-paper p-4">
      <div class="w-full max-w-md space-y-4">
        <section class="rounded-[2rem] border border-rule bg-card p-8 shadow-2xl sm:p-10">
          <app-brand-mark [large]="true" />
          <h1 class="mt-8 text-2xl font-semibold">Ingresá a tu cuenta</h1>
          <p class="mt-1 mb-6 text-sm text-ink-soft">Usá tu correo y tu contraseña para ver la bandeja de proveedores.</p>

          @if (sessionExpired()) {
            <p class="mb-4 rounded-control bg-pending-soft p-3 text-sm text-pending" role="status">
              Tu sesión venció. Ingresá de nuevo para seguir.
            </p>
          }
          @if (error()) {
            <p class="mb-4 rounded-control bg-stamp-soft p-3 text-sm text-stamp" role="alert">{{ error() }}</p>
          }

          <form [formGroup]="form" (ngSubmit)="submit()" class="space-y-1">
            <mat-form-field appearance="outline" class="w-full">
              <mat-label>Correo</mat-label>
              <input matInput type="email" name="email" autocomplete="username" formControlName="email" />
            </mat-form-field>
            <mat-form-field appearance="outline" class="w-full">
              <mat-label>Contraseña</mat-label>
              <input
                matInput
                name="password"
                autocomplete="current-password"
                formControlName="password"
                [type]="visible() ? 'text' : 'password'"
              />
              <button
                mat-icon-button
                matSuffix
                type="button"
                [attr.aria-label]="visible() ? 'Ocultar contraseña' : 'Mostrar contraseña'"
                (click)="visible.set(!visible())"
              >
                <mat-icon>{{ visible() ? 'visibility_off' : 'visibility' }}</mat-icon>
              </button>
            </mat-form-field>
            <button
              mat-flat-button
              type="submit"
              class="!h-12 w-full"
              [disabled]="form.invalid || submitting()"
            >
              @if (submitting()) {
                <mat-spinner diameter="18" />
                Ingresando
              } @else {
                Ingresar
              }
            </button>
          </form>
        </section>

        @if (accounts.length) {
        <section class="rounded-card border border-rule bg-card p-4" aria-label="Cuentas de demostración">
          <h2 class="mb-2 text-sm font-semibold">Cuentas de demostración</h2>
          <ul class="space-y-1">
            @for (a of accounts; track a.email) {
              <li class="flex items-center justify-between gap-2 text-sm">
                <span class="min-w-0">
                  <span class="block truncate">{{ a.email }}</span>
                  <span class="text-xs text-ink-soft">{{ roleLabel(a.role) }}</span>
                </span>
                <button mat-button type="button" (click)="useAccount(a.email)">Usar</button>
              </li>
            }
          </ul>
          <p class="mt-2 text-xs text-ink-soft">Contraseña de las tres: {{ demoPassword }}</p>
        </section>
        }
      </div>
    </main>
  `,
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly sessionExpired = input<string | undefined>();

  protected readonly accounts = DEMO_ACCOUNTS;
  protected readonly demoPassword = DEMO_PASSWORD;
  protected readonly roleLabel = (role: string) => ROLE_LABELS[role];
  protected readonly visible = signal(false);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  protected useAccount(email: string) {
    this.form.setValue({ email, password: DEMO_PASSWORD });
  }

  protected submit() {
    if (this.form.invalid || this.submitting()) {
      return;
    }
    this.submitting.set(true);
    this.error.set(null);
    this.auth.login(this.form.getRawValue()).subscribe({
      next: () => this.router.navigateByUrl('/'),
      error: (e: HttpErrorResponse) => {
        this.submitting.set(false);
        this.error.set(
          e.status === 429
            ? 'Hiciste demasiados intentos. Esperá unos minutos y probá de nuevo.'
            : e.status === 401
              ? 'El correo o la contraseña no son correctos.'
              : 'No pudimos ingresar. Probá de nuevo en un rato.',
        );
      },
    });
  }
}
