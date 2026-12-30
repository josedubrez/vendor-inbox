import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ROLE_LABELS } from './badges';
import { AuthService } from './core/auth.service';
import { ThemeService } from './core/theme.service';
import { BrandMark } from './shared/brand-mark';
import { StatusBadge } from './shared/status-badge';

interface NavItem {
  label: string;
  icon: string;
  link: string;
  exact: boolean;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const NAV: NavGroup[] = [
  { label: 'Bandeja', items: [{ label: 'Bandeja de entrada', icon: 'inbox', link: '/', exact: true }] },
  { label: 'Documentos', items: [{ label: 'Todos los documentos', icon: 'description', link: '/documentos', exact: false }] },
];

@Component({
  selector: 'app-shell',
  imports: [BrandMark, MatButtonModule, MatIconModule, RouterLink, RouterLinkActive, RouterOutlet, StatusBadge],
  template: `
    <div class="min-h-screen lg:flex">
      <header class="sticky top-0 z-30 flex h-12 items-center gap-2 border-b border-rule bg-card px-2 lg:hidden">
        <button mat-icon-button type="button" aria-label="Abrir el menú" (click)="drawer.set(true)">
          <mat-icon>menu</mat-icon>
        </button>
        <app-brand-mark />
      </header>

      @if (drawer()) {
        <div class="fixed inset-0 z-40 bg-black/50 lg:hidden" (click)="drawer.set(false)"></div>
      }

      <aside
        class="fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col border-r border-rule bg-card transition-transform duration-200 lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:translate-x-0"
        [class]="drawer() ? 'translate-x-0' : '-translate-x-full'"
      >
        <div class="flex h-14 items-center justify-between px-4">
          <app-brand-mark />
          <div class="lg:hidden">
            <button mat-icon-button type="button" aria-label="Cerrar el menú" (click)="drawer.set(false)">
              <mat-icon>close</mat-icon>
            </button>
          </div>
        </div>

        <nav class="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Principal" (click)="drawer.set(false)">
          @for (group of groups; track group.label) {
            <div>
              <p class="mb-1 px-3 text-xs font-medium tracking-wider text-ink-faint uppercase">{{ group.label }}</p>
              @for (item of group.items; track item.link) {
                <a
                  [routerLink]="item.link"
                  routerLinkActive="bg-brand-soft font-semibold text-brand-strong before:bg-brand-ink"
                  [routerLinkActiveOptions]="{ exact: item.exact }"
                  class="relative flex h-10 items-center gap-3 rounded-control px-3 text-sm text-ink-soft no-underline hover:bg-field before:absolute before:top-1.5 before:bottom-1.5 before:left-0 before:w-[3px] before:rounded-full"
                >
                  <mat-icon>{{ item.icon }}</mat-icon>
                  {{ item.label }}
                </a>
              }
            </div>
          }
        </nav>

        <div class="border-t border-rule p-3">
          <div class="flex items-center gap-3 px-2 pb-2">
            <span class="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-sm font-semibold text-brand-strong">
              {{ initial() }}
            </span>
            <div class="min-w-0 space-y-1">
              <p class="truncate text-sm" data-testid="user-email">{{ auth.user()?.email }}</p>
              <app-status-badge [label]="roleLabel()" data-testid="role-chip" />
            </div>
          </div>
          <button mat-button type="button" class="!w-full !justify-start" (click)="theme.toggle()">
            <mat-icon>{{ theme.theme() === 'dark' ? 'light_mode' : 'dark_mode' }}</mat-icon>
            {{ theme.theme() === 'dark' ? 'Tema claro' : 'Tema oscuro' }}
          </button>
          <button mat-button type="button" class="!w-full !justify-start !text-stamp" (click)="logout()">
            <mat-icon>logout</mat-icon>
            Cerrar sesión
          </button>
        </div>
      </aside>

      <main class="min-w-0 flex-1">
        <div class="mx-auto w-full max-w-[1800px] p-4 sm:p-6">
          <router-outlet />
        </div>
      </main>
    </div>
  `,
})
export class Shell {
  private readonly router = inject(Router);
  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(ThemeService);

  protected readonly groups = NAV;
  protected readonly drawer = signal(false);
  protected readonly initial = computed(() => (this.auth.user()?.email ?? '?').charAt(0).toUpperCase());
  protected readonly roleLabel = computed(() => ROLE_LABELS[this.auth.user()?.role ?? ''] ?? '');

  protected logout() {
    this.auth.logout().subscribe(() => this.router.navigateByUrl('/login'));
  }
}
