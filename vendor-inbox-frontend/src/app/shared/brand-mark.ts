import { Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-brand-mark',
  imports: [MatIconModule],
  template: `
    <span class="flex items-center gap-3">
      <span
        class="grid shrink-0 place-items-center rounded-[10px] bg-linear-to-br from-[var(--brand-mark-from)] to-[var(--brand-mark-to)] text-[var(--brand-mark-glyph)]"
        [class]="large() ? 'size-11' : 'size-8'"
      >
        <mat-icon aria-hidden="true">move_to_inbox</mat-icon>
      </span>
      <span class="font-brand leading-none" [class]="large() ? 'text-[34px]' : 'text-xl'">Vendor Inbox</span>
    </span>
  `,
})
export class BrandMark {
  readonly large = input(false);
}
