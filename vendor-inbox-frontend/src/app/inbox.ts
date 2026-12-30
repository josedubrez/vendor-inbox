import { Component, computed, inject, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { firstValueFrom } from 'rxjs';
import { SubmitResponse } from './api.models';
import { processingBadge } from './badges';
import { AuthService } from './core/auth.service';
import { NotificationService } from './core/notification.service';
import { DocumentGrid } from './document-grid';
import { PageHeader } from './shared/page-header';
import { SubmitDialog } from './submit-dialog';
import { VendorDocumentsService } from './vendor-documents.service';

@Component({
  selector: 'app-inbox',
  imports: [DocumentGrid, MatButtonModule, MatCardModule, MatIconModule, PageHeader],
  template: `
    <app-page-header title="Bandeja" subtitle="Los documentos de tus proveedores, clasificados y listos para revisar.">
      @if (auth.canSubmit()) {
        <button actions mat-flat-button type="button" class="!h-10" (click)="openSubmit()">
          <mat-icon>add</mat-icon>
          Nuevo documento
        </button>
      }
    </app-page-header>

    <div class="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      @for (stat of stats(); track stat.id) {
        <mat-card appearance="outlined">
          <div class="flex items-center justify-between p-4" [attr.data-testid]="'stat-' + stat.id">
            <div>
              <p class="text-sm text-ink-soft">{{ stat.label }}</p>
              @if (documents.isLoading()) {
                <div class="mt-2 h-8 w-12 animate-pulse rounded bg-field"></div>
              } @else {
                <p class="text-3xl font-semibold tabular-nums" data-testid="stat-value">{{ stat.value }}</p>
              }
            </div>
            <span class="grid size-10 place-items-center rounded-full bg-brand-soft text-brand-ink">
              <mat-icon>{{ stat.icon }}</mat-icon>
            </span>
          </div>
        </mat-card>
      }
    </div>

    <app-document-grid
      [documents]="list()"
      [loading]="documents.isLoading()"
      [failed]="documents.error() !== undefined"
      (retry)="documents.reload()"
    />
  `,
})
export class Inbox {
  private readonly service = inject(VendorDocumentsService);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);
  protected readonly auth = inject(AuthService);

  protected readonly documents = resource({
    loader: () => firstValueFrom(this.service.list()),
  });

  protected readonly list = computed(() => (this.documents.hasValue() ? this.documents.value() : []));

  protected readonly stats = computed(() => {
    const list = this.list();
    const count = (field: 'processingStatus' | 'syncStatus', status: string) =>
      list.filter((d) => d[field] === status).length;
    return [
      { id: 'total', label: 'Total', icon: 'inbox', value: list.length },
      { id: 'review', label: 'En revisión', icon: 'rule', value: count('processingStatus', 'NEEDS_REVIEW') },
      { id: 'classified', label: 'Clasificados', icon: 'task_alt', value: count('processingStatus', 'CLASSIFIED') },
      { id: 'pending', label: 'Pendientes de sync', icon: 'sync', value: count('syncStatus', 'PENDING_SYNC') },
    ];
  });

  protected openSubmit() {
    this.dialog
      .open<SubmitDialog, void, SubmitResponse>(SubmitDialog, { width: '640px', maxWidth: '92vw' })
      .afterClosed()
      .subscribe((response) => {
        if (response) {
          this.notifications.success(`Procesamos el documento. Quedó ${processingBadge(response.processingStatus).label.toLowerCase()}.`);
          this.documents.reload();
        }
      });
  }
}
