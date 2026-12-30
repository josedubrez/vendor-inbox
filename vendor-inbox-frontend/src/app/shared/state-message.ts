import { Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

export type StateKind = 'empty' | 'error' | 'loading';

@Component({
  selector: 'app-state-message',
  imports: [MatIconModule],
  template: `
    @if (kind() === 'loading') {
      <div class="space-y-3 p-6" role="status" aria-label="Cargando">
        <div class="h-4 w-1/3 animate-pulse rounded bg-field"></div>
        <div class="h-4 w-full animate-pulse rounded bg-field"></div>
        <div class="h-4 w-5/6 animate-pulse rounded bg-field"></div>
        <div class="h-4 w-2/3 animate-pulse rounded bg-field"></div>
      </div>
    } @else {
      <div
        class="flex flex-col items-center gap-2 px-6 py-12 text-center"
        [attr.role]="kind() === 'error' ? 'alert' : null"
      >
        <mat-icon [class]="iconClass()">{{ iconName() }}</mat-icon>
        <p class="text-base font-semibold">{{ title() }}</p>
        @if (hint()) {
          <p class="max-w-md text-sm text-ink-soft">{{ hint() }}</p>
        }
        <div class="mt-2">
          <ng-content />
        </div>
      </div>
    }
  `,
})
export class StateMessage {
  readonly kind = input<StateKind>('empty');
  readonly title = input('');
  readonly hint = input('');
  readonly icon = input<string | null>(null);

  protected readonly iconName = computed(
    () => this.icon() ?? (this.kind() === 'error' ? 'error_outline' : 'inbox'),
  );

  protected readonly iconClass = computed(() =>
    this.kind() === 'error' ? 'text-stamp' : 'text-ink-faint',
  );
}
