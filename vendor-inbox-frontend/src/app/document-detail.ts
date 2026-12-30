import { Component, inject, input, resource } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import {
  areaLabel,
  docTypeLabel,
  formatAmount,
  orNoData,
  priorityBadge,
  processingBadge,
  syncBadge,
} from './badges';
import { fieldLabel, priorityReasonLabel, warningLabel } from './localize';
import { PageHeader } from './shared/page-header';
import { StateMessage } from './shared/state-message';
import { StatusBadge } from './shared/status-badge';
import { VendorDocumentsService } from './vendor-documents.service';

@Component({
  selector: 'app-document-detail',
  imports: [MatCardModule, MatIconModule, PageHeader, RouterLink, StateMessage, StatusBadge],
  template: `
    <a routerLink="/" class="mb-4 inline-flex items-center gap-1 text-sm font-medium no-underline hover:underline">
      <mat-icon class="!size-5 !text-xl">arrow_back</mat-icon>
      Volver a la bandeja
    </a>
    @if (doc.isLoading()) {
      <app-state-message kind="loading" />
    } @else if (doc.error()) {
      <app-state-message kind="error" title="No encontramos el documento" hint="Puede que ya no exista o que no tengas acceso." />
    } @else if (doc.value(); as d) {
      <app-page-header [title]="typeLabel(d.result.docType)" [subtitle]="d.vendorId + ' / ' + orNoData(d.result.extractedFields?.documentNumber)">
        <div actions class="flex flex-wrap gap-2">
          <app-status-badge [label]="priority(d.result.priority).label" [tone]="priority(d.result.priority).tone" />
          <app-status-badge [label]="processing(d.result.processingStatus).label" [tone]="processing(d.result.processingStatus).tone" />
          <app-status-badge [label]="sync(d.result.syncStatus).label" [tone]="sync(d.result.syncStatus).tone" />
          <app-status-badge [label]="d.format" />
        </div>
      </app-page-header>

      <div class="grid gap-4 lg:grid-cols-2">
        <mat-card appearance="outlined">
          <div class="p-5">
            <h2 class="mb-3 text-base font-semibold">Campos extraídos</h2>
            <dl class="grid grid-cols-[9rem_1fr] gap-y-2 text-sm">
              <dt class="text-ink-soft">Proveedor</dt>
              <dd>{{ d.vendorId }}</dd>
              <dt class="text-ink-soft">Área</dt>
              <dd>{{ area(d.result.area) }}</dd>
              <dt class="text-ink-soft">Emisor</dt>
              <dd>{{ orNoData(d.result.extractedFields?.issuerName) }}</dd>
              <dt class="text-ink-soft">Número</dt>
              <dd>{{ orNoData(d.result.extractedFields?.documentNumber) }}</dd>
              <dt class="text-ink-soft">Emisión</dt>
              <dd>{{ orNoData(d.result.extractedFields?.issueDate) }}</dd>
              <dt class="text-ink-soft">Vencimiento</dt>
              <dd>{{ orNoData(d.result.extractedFields?.dueDate) }}</dd>
              <dt class="text-ink-soft">Total</dt>
              <dd>{{ amount(d.result.extractedFields?.total ?? null, d.result.extractedFields?.currency ?? null) }}</dd>
              <dt class="text-ink-soft">Motivo de prioridad</dt>
              <dd>{{ orNoData(reason(d.result.priorityReason)) }}</dd>
            </dl>
          </div>
        </mat-card>

        <mat-card appearance="outlined">
          <div class="p-5">
            <h2 class="mb-3 text-base font-semibold">Otros campos encontrados</h2>
            @if (entries(d.result.extractedFields?.additionalFields).length) {
              <dl class="grid grid-cols-[10rem_1fr] gap-y-2 text-sm" data-testid="additional-fields">
                @for (e of entries(d.result.extractedFields?.additionalFields); track e[0]) {
                  <dt class="break-all text-ink-soft">{{ e[0] }}</dt>
                  <dd class="break-all">{{ e[1] }}</dd>
                }
              </dl>
            } @else {
              <p class="text-sm text-ink-soft">El documento no trae otros campos.</p>
            }
          </div>
        </mat-card>

        <mat-card appearance="outlined">
          <div class="p-5">
            <h2 class="mb-3 text-base font-semibold">Metadatos del proveedor</h2>
            @if (entries(d.metadata).length) {
              <dl class="grid grid-cols-[10rem_1fr] gap-y-2 text-sm" data-testid="metadata">
                @for (e of entries(d.metadata); track e[0]) {
                  <dt class="break-all text-ink-soft">{{ e[0] }}</dt>
                  <dd class="break-all">{{ e[1] }}</dd>
                }
              </dl>
            } @else {
              <p class="text-sm text-ink-soft">El proveedor no mandó campos extra.</p>
            }
          </div>
        </mat-card>

        <mat-card appearance="outlined">
          <div class="space-y-4 p-5">
            <h2 class="text-base font-semibold">Faltantes y avisos</h2>
            @if (d.result.error) {
              <p class="rounded-control bg-stamp-soft p-3 text-sm text-stamp" role="alert">{{ d.result.error }}</p>
            }
            @if (d.result.missingFields.length) {
              <div>
                <h3 class="mb-1 text-sm font-semibold">Datos que faltan</h3>
                <ul class="list-disc space-y-1 pl-5 text-sm" data-testid="missing-fields">
                  @for (m of d.result.missingFields; track m) {
                    <li>{{ field(m) }}</li>
                  }
                </ul>
              </div>
            }
            @if (d.result.validationWarnings.length) {
              <div>
                <h3 class="mb-1 text-sm font-semibold">Avisos</h3>
                <ul class="list-disc space-y-1 pl-5 text-sm" data-testid="warnings">
                  @for (w of d.result.validationWarnings; track w) {
                    <li>{{ warning(w) }}</li>
                  }
                </ul>
              </div>
            }
            @if (!d.result.error && !d.result.missingFields.length && !d.result.validationWarnings.length) {
              <p class="text-sm text-ink-soft">No encontramos datos faltantes ni avisos.</p>
            }
          </div>
        </mat-card>

        <mat-card appearance="outlined" class="lg:col-span-2">
          <div class="p-5">
            <h2 class="text-base font-semibold">Acciones sugeridas</h2>
            <p class="mb-3 text-sm text-ink-soft">Son solo sugerencias: por ahora no se ejecuta nada.</p>
            @if (d.result.suggestedActions.length) {
              <ul class="grid gap-2 sm:grid-cols-2" data-testid="suggested-actions">
                @for (a of d.result.suggestedActions; track a.code) {
                  <li class="flex flex-wrap items-center gap-2 rounded-control border border-rule p-3 text-sm">
                    <span>{{ a.label }}</span>
                    @if (a.requiresApproval) {
                      <app-status-badge label="Requiere aprobación" tone="warning" />
                    }
                    @if (a.missingParams.length) {
                      <span class="text-xs text-ink-soft">Necesita: {{ paramLabels(a.missingParams) }}</span>
                    }
                  </li>
                }
              </ul>
            } @else {
              <p class="text-sm text-ink-soft">No hay acciones sugeridas para este documento.</p>
            }
          </div>
        </mat-card>

        <mat-card appearance="outlined" class="lg:col-span-2">
          <div class="p-5">
            <h2 class="mb-3 text-base font-semibold">Texto original</h2>
            <pre class="max-h-96 overflow-auto whitespace-pre-wrap rounded-control bg-field p-4 font-mono text-xs" data-testid="original">{{ d.content }}</pre>
          </div>
        </mat-card>
      </div>
    }
  `,
})
export class DocumentDetail {
  private readonly service = inject(VendorDocumentsService);

  readonly id = input.required<string>();
  protected readonly doc = resource({
    params: () => this.id(),
    loader: ({ params }) => firstValueFrom(this.service.get(params)),
  });

  protected readonly typeLabel = docTypeLabel;
  protected readonly area = areaLabel;
  protected readonly amount = formatAmount;
  protected readonly orNoData = orNoData;
  protected readonly priority = priorityBadge;
  protected readonly processing = processingBadge;
  protected readonly sync = syncBadge;
  protected readonly reason = priorityReasonLabel;
  protected readonly warning = warningLabel;
  protected readonly field = fieldLabel;

  protected paramLabels(params: string[]): string {
    return params.map(fieldLabel).join(', ');
  }

  protected entries(values: Record<string, string> | null | undefined): [string, string][] {
    return values ? Object.entries(values) : [];
  }
}
