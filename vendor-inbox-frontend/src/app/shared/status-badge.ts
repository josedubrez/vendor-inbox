import { Component, computed, input } from '@angular/core';
import { Tone } from '../badges';

const TONE_CLASSES: Record<Tone, string> = {
  success: 'bg-verified-soft text-verified',
  warning: 'bg-pending-soft text-pending',
  danger: 'bg-stamp-soft text-stamp',
  neutral: 'bg-field text-ink-soft border border-rule',
};

@Component({
  selector: 'app-status-badge',
  template: `<span [class]="classes()">{{ label() }}</span>`,
  host: { class: 'inline-flex' },
})
export class StatusBadge {
  readonly label = input.required<string>();
  readonly tone = input<Tone>('neutral');

  protected readonly classes = computed(
    () =>
      `inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${TONE_CLASSES[this.tone()]}`,
  );
}
