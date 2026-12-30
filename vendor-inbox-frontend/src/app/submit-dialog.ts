import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { ContentFormat, SubmitResponse } from './api.models';
import { VendorDocumentsService } from './vendor-documents.service';

type FormatChoice = 'AUTO' | ContentFormat;

interface ExtraField {
  key: string;
  value: string;
}

const FORMATS: FormatChoice[] = ['AUTO', 'TEXT', 'JSON', 'XML', 'CSV'];

function formatFromFileName(name: string): FormatChoice {
  const ext = name.split('.').pop()?.toLowerCase();
  return ext === 'json' ? 'JSON' : ext === 'xml' ? 'XML' : ext === 'csv' ? 'CSV' : ext === 'txt' ? 'TEXT' : 'AUTO';
}

function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

@Component({
  selector: 'app-submit-dialog',
  imports: [
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSelectModule,
    RouterLink,
  ],
  template: `
    <h2 mat-dialog-title>Nuevo documento</h2>
    <form (submit)="submit($event)">
      <mat-dialog-content class="!pt-2">
        <p class="mb-4 text-sm text-ink-soft">
          Pegá el texto, JSON, XML o CSV que mandó el proveedor, o cargá un archivo. Si el proveedor manda campos
          extra, sumalos abajo.
        </p>
        <div class="grid gap-x-4 sm:grid-cols-2">
          <mat-form-field appearance="outline" class="sm:col-span-2">
            <mat-label>ID de proveedor</mat-label>
            <input matInput name="vendorId" [value]="vendorId()" (input)="vendorId.set(value($event))" />
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Tipo (opcional)</mat-label>
            <input matInput name="docType" [value]="docType()" (input)="docType.set(value($event))" />
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Número (opcional)</mat-label>
            <input matInput name="documentNumber" [value]="documentNumber()" (input)="documentNumber.set(value($event))" />
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Formato</mat-label>
            <mat-select name="format" [value]="format()" (selectionChange)="format.set($event.value)">
              @for (f of formats; track f) {
                <mat-option [value]="f">{{ f === 'AUTO' ? 'Detectar automáticamente' : f }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <div class="mb-4 flex items-center">
            <input
              #file
              type="file"
              name="file"
              class="hidden"
              accept=".json,.xml,.csv,.txt,text/*,application/json,application/xml"
              (change)="loadFile($event)"
            />
            <button mat-stroked-button type="button" class="!h-11" (click)="file.click()">
              <mat-icon>upload_file</mat-icon>
              Cargar archivo
            </button>
          </div>
          <mat-form-field appearance="outline" class="sm:col-span-2">
            <mat-label>Documento</mat-label>
            <textarea
              matInput
              name="content"
              rows="8"
              class="font-mono text-xs"
              [value]="content()"
              (input)="content.set(value($event))"
            ></textarea>
          </mat-form-field>
        </div>

        <fieldset class="m-0 border-0 p-0">
          <legend class="mb-2 text-sm font-semibold">Campos extra del proveedor</legend>
          @for (e of extras(); track $index) {
            <div class="grid grid-cols-[1fr_1fr_auto] items-start gap-2">
              <mat-form-field appearance="outline" subscriptSizing="dynamic">
                <mat-label>Nombre del campo</mat-label>
                <input matInput name="extraKey" [value]="e.key" (input)="setExtra($index, 'key', value($event))" />
              </mat-form-field>
              <mat-form-field appearance="outline" subscriptSizing="dynamic">
                <mat-label>Valor</mat-label>
                <input matInput name="extraValue" [value]="e.value" (input)="setExtra($index, 'value', value($event))" />
              </mat-form-field>
              <button mat-icon-button type="button" aria-label="Quitar campo" class="mt-1" (click)="removeExtra($index)">
                <mat-icon>close</mat-icon>
              </button>
            </div>
            <div class="h-2"></div>
          }
          <button mat-button type="button" (click)="addExtra()">
            <mat-icon>add</mat-icon>
            Agregar campo
          </button>
        </fieldset>

        @if (message(); as m) {
          <p
            class="mt-4 rounded-control p-3 text-sm"
            [class]="m.error ? 'bg-stamp-soft text-stamp' : 'bg-pending-soft text-pending'"
            [attr.role]="m.error ? 'alert' : 'status'"
          >
            {{ m.text }}
            @if (m.id) {
              <a class="font-semibold underline" [routerLink]="['/documentos', m.id]" (click)="close()">Ver documento</a>
            }
          </p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end" class="!px-6 !pb-4">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button
          mat-flat-button
          type="submit"
          class="!h-10"
          [disabled]="submitting() || !vendorId().trim() || !content().trim()"
        >
          @if (submitting()) {
            <mat-spinner diameter="18" />
            Procesando
          } @else {
            Enviar
          }
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class SubmitDialog {
  private readonly service = inject(VendorDocumentsService);
  private readonly ref = inject<MatDialogRef<SubmitDialog, SubmitResponse>>(MatDialogRef);

  protected readonly formats = FORMATS;
  protected readonly submitting = signal(false);
  protected readonly message = signal<{ text: string; error: boolean; id?: string } | null>(null);

  protected readonly vendorId = signal('');
  protected readonly docType = signal('');
  protected readonly documentNumber = signal('');
  protected readonly content = signal('');
  protected readonly format = signal<FormatChoice>('AUTO');
  protected readonly extras = signal<ExtraField[]>([]);

  protected value(event: Event): string {
    return (event.target as HTMLInputElement | HTMLTextAreaElement).value;
  }

  protected addExtra() {
    this.extras.update((list) => [...list, { key: '', value: '' }]);
  }

  protected removeExtra(index: number) {
    this.extras.update((list) => list.filter((_, i) => i !== index));
  }

  protected setExtra(index: number, field: keyof ExtraField, value: string) {
    this.extras.update((list) => list.map((e, i) => (i === index ? { ...e, [field]: value } : e)));
  }

  protected async loadFile(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) {
      return;
    }
    this.content.set(await readFile(file));
    this.format.set(formatFromFileName(file.name));
  }

  protected close() {
    this.ref.close();
  }

  protected submit(event: Event) {
    event.preventDefault();
    this.submitting.set(true);
    this.message.set(null);
    const metadata: Record<string, string> = {};
    for (const e of this.extras()) {
      if (e.key.trim()) {
        metadata[e.key.trim()] = e.value;
      }
    }
    this.service
      .submit({
        vendorId: this.vendorId().trim(),
        docType: this.docType().trim() || null,
        documentNumber: this.documentNumber().trim() || null,
        content: this.content(),
        format: this.format() === 'AUTO' ? null : (this.format() as ContentFormat),
        metadata,
      })
      .subscribe({
        next: (response) => {
          this.submitting.set(false);
          if (response.duplicate) {
            this.message.set({
              text: 'Este documento ya lo recibimos antes, no se volvió a procesar.',
              error: false,
              id: response.id,
            });
            return;
          }
          this.ref.close(response);
        },
        error: (e: HttpErrorResponse) => {
          this.submitting.set(false);
          this.message.set({
            text:
              e.status === 400
                ? 'Completá el proveedor y el documento, y revisá que el formato sea válido.'
                : e.status === 403
                  ? 'No tenés permiso para enviar documentos.'
                  : 'No pudimos enviar el documento. Probá de nuevo.',
            error: true,
          });
        },
      });
  }
}
