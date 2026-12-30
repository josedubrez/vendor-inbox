import { Component, inject, input, output } from '@angular/core';
import { Sort } from '@angular/material/sort';
import { Router } from '@angular/router';
import { DocumentSummary } from './api.models';
import {
  areaLabel,
  docTypeLabel,
  formatDateTime,
  orNoData,
  priorityBadge,
  processingBadge,
  syncBadge,
} from './badges';
import { DataGrid, GridColumn } from './shared/data-grid';
import { StatusBadge } from './shared/status-badge';

@Component({
  selector: 'app-document-grid',
  imports: [DataGrid, StatusBadge],
  template: `
    <app-data-grid
      [rows]="documents()"
      [columns]="columns"
      [loading]="loading()"
      [failed]="failed()"
      failedTitle="No pudimos cargar los documentos"
      emptyTitle="Todavía no hay documentos"
      emptyHint="Cuando un proveedor te mande un documento, lo vas a ver acá."
      searchLabel="Buscar documentos"
      [initialSort]="initialSort"
      (rowClick)="open($event)"
      (retry)="retry.emit()"
    >
      <ng-template #cell let-row let-column="column">
        @switch (column) {
          @case ('priority') {
            <app-status-badge [label]="priority(row).label" [tone]="priority(row).tone" />
          }
          @case ('processing') {
            <app-status-badge [label]="processing(row).label" [tone]="processing(row).tone" />
          }
          @case ('sync') {
            <app-status-badge [label]="sync(row).label" [tone]="sync(row).tone" />
          }
          @default {
            {{ text(row, column) }}
          }
        }
      </ng-template>
    </app-data-grid>
  `,
})
export class DocumentGrid {
  private readonly router = inject(Router);

  readonly documents = input.required<DocumentSummary[]>();
  readonly loading = input(false);
  readonly failed = input(false);
  readonly retry = output<void>();

  protected readonly initialSort: Sort = { active: 'priority', direction: 'asc' };

  protected readonly columns: GridColumn<DocumentSummary>[] = [
    { id: 'priority', header: 'Prioridad', sortable: true, text: (d) => priorityBadge(d.priority).label },
    { id: 'vendor', header: 'Proveedor', sortable: true, text: (d) => d.vendorId },
    { id: 'number', header: 'Número', sortable: true, text: (d) => orNoData(d.documentNumber) },
    { id: 'type', header: 'Tipo', sortable: true, text: (d) => docTypeLabel(d.docType) },
    { id: 'area', header: 'Área', sortable: true, text: (d) => areaLabel(d.area) },
    { id: 'processing', header: 'Procesamiento', sortable: true, text: (d) => processingBadge(d.processingStatus).label },
    { id: 'sync', header: 'Sync', sortable: true, text: (d) => syncBadge(d.syncStatus).label },
    {
      id: 'created',
      header: 'Creado',
      sortable: true,
      text: (d) => formatDateTime(d.createdAt),
      sortValue: (d) => new Date(d.createdAt).getTime(),
    },
  ];

  protected readonly priority = (d: DocumentSummary) => priorityBadge(d.priority);
  protected readonly processing = (d: DocumentSummary) => processingBadge(d.processingStatus);
  protected readonly sync = (d: DocumentSummary) => syncBadge(d.syncStatus);

  protected text(row: DocumentSummary, column: string): string {
    return this.columns.find((c) => c.id === column)?.text(row) ?? '';
  }

  protected open(document: DocumentSummary) {
    this.router.navigate(['/documentos', document.id]);
  }
}
