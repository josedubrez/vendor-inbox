import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { DocumentSummary } from './api.models';
import { AuthService } from './core/auth.service';
import { Inbox } from './inbox';
import { VendorDocumentsService } from './vendor-documents.service';

const base: DocumentSummary = {
  id: '1',
  vendorId: 'acme',
  documentNumber: '0001-100',
  docType: 'FACTURA_PROVEEDOR',
  area: 'FINANZAS_CUENTAS_A_PAGAR',
  priority: 'P2',
  processingStatus: 'NEEDS_REVIEW',
  syncStatus: 'NOT_SYNCED',
  createdAt: '2026-01-01T10:30:00Z',
};

const documents: DocumentSummary[] = [
  base,
  { ...base, id: '2', vendorId: 'globex', documentNumber: null, docType: null, priority: 'P0', processingStatus: 'CLASSIFIED', syncStatus: 'PENDING_SYNC' },
  { ...base, id: '3', vendorId: 'initech', priority: 'P3', processingStatus: 'CLASSIFIED' },
];

async function setup(list: () => unknown, canSubmit = true) {
  TestBed.configureTestingModule({
    imports: [Inbox],
    providers: [
      provideRouter([]),
      { provide: VendorDocumentsService, useValue: { list } },
      { provide: AuthService, useValue: { canSubmit: () => canSubmit } },
    ],
  });
  const fixture = TestBed.createComponent(Inbox);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

const rows = (el: HTMLElement) => Array.from(el.querySelectorAll('tr.mat-mdc-row'));
const newButton = (el: HTMLElement) =>
  Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Nuevo documento'));

describe('Inbox', () => {
  it('computes the four stat cards from the list', async () => {
    const { el } = await setup(() => of(documents));
    const value = (id: string) => el.querySelector(`[data-testid=stat-${id}] [data-testid=stat-value]`)?.textContent?.trim();
    expect(value('total')).toBe('3');
    expect(value('review')).toBe('1');
    expect(value('classified')).toBe('2');
    expect(value('pending')).toBe('1');
    const labels = el.textContent ?? '';
    expect(labels).toContain('En revisión');
    expect(labels).toContain('Clasificados');
    expect(labels).toContain('Pendientes de sync');
  });

  it('renders a grid row per document with badges and missing values as Sin dato', async () => {
    const { el } = await setup(() => of(documents));
    expect(rows(el).length).toBe(3);
    const headers = Array.from(el.querySelectorAll('th')).map((h) => h.textContent?.trim());
    expect(headers).toEqual(['Prioridad', 'Proveedor', 'Número', 'Tipo', 'Área', 'Procesamiento', 'Sync', 'Creado']);
    const first = rows(el)[1].textContent ?? '';
    expect(first).toContain('P2');
    expect(first).toContain('acme');
    expect(first).toContain('0001-100');
    expect(first).toContain('Factura de proveedor');
    expect(first).toContain('En revisión');
    expect(first).toContain('Sin sincronizar');
    expect(rows(el)[0].textContent).toContain('Sin dato');
    expect(rows(el)[0].textContent).toContain('Pendiente de sync');
  });

  it('lists the most urgent documents first', async () => {
    const { el } = await setup(() => of(documents));
    const vendors = rows(el).map((r) => r.querySelectorAll('td')[1].textContent?.trim());
    expect(vendors).toEqual(['globex', 'acme', 'initech']);
  });

  it('filters the rows with the search box', async () => {
    const { fixture, el } = await setup(() => of(documents));
    const input = el.querySelector('input[name=search]') as HTMLInputElement;
    input.value = 'globex';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(rows(el).length).toBe(1);
    expect(rows(el)[0].textContent).toContain('globex');
  });

  it('opens the detail when a row is clicked', async () => {
    const { el } = await setup(() => of(documents));
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    (rows(el)[0] as HTMLElement).click();
    expect(navigate).toHaveBeenCalledWith(['/documentos', '2']);
  });

  it('shows an empty state when there are no documents', async () => {
    const { el } = await setup(() => of([]));
    expect(el.textContent).toContain('Todavía no hay documentos');
    expect(rows(el).length).toBe(0);
  });

  it('shows an alert when loading fails', async () => {
    const { el } = await setup(() => throwError(() => new HttpErrorResponse({ status: 500 })));
    expect(el.querySelector('[role=alert]')?.textContent).toContain('No pudimos cargar los documentos');
  });

  it('hides the new document button from a viewer', async () => {
    const { el } = await setup(() => of(documents), false);
    expect(newButton(el)).toBeUndefined();
  });

  it('shows the new document button to an analyst and opens the dialog', async () => {
    const { fixture, el } = await setup(() => of(documents), true);
    const button = newButton(el) as HTMLButtonElement;
    expect(button).toBeDefined();
    button.click();
    fixture.detectChanges();
    const dialog = document.querySelector('mat-dialog-container');
    expect(dialog?.textContent).toContain('Nuevo documento');
  });
});
