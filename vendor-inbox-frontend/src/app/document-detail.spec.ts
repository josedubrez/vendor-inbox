import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { DocumentDetail as Detail } from './api.models';
import { DocumentDetail } from './document-detail';
import { VendorDocumentsService } from './vendor-documents.service';

const detail: Detail = {
  id: '1',
  vendorId: 'acme',
  content: '{"numero":"J-1","cuit":"30-1"}',
  format: 'JSON',
  metadata: { canal: 'portal' },
  createdAt: '2026-01-01T00:00:00Z',
  result: {
    docType: 'FACTURA_PROVEEDOR',
    area: 'FINANZAS_CUENTAS_A_PAGAR',
    extractedFields: {
      issuerName: 'ACME',
      documentNumber: 'J-1',
      issueDate: '2099-01-01',
      dueDate: null,
      subtotal: null,
      tax: null,
      total: 500,
      currency: 'ARS',
      additionalFields: { cuit: '30-1', orden_compra: 'OC-77' },
    },
    missingFields: ['dueDate'],
    validationWarnings: ['La fecha de emisión es futura'],
    priority: 'P3',
    priorityReason: 'No urgency or validation issues',
    suggestedActions: [{ code: 'REGISTER', label: 'Registrar factura', requiresApproval: true, missingParams: ['dueDate'] }],
    processingStatus: 'NEEDS_REVIEW',
    syncStatus: 'PENDING_SYNC',
    error: null,
  },
};

async function render(get: () => unknown) {
  TestBed.configureTestingModule({
    imports: [DocumentDetail],
    providers: [provideRouter([]), { provide: VendorDocumentsService, useValue: { get } }],
  });
  const fixture = TestBed.createComponent(DocumentDetail);
  fixture.componentRef.setInput('id', '1');
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('DocumentDetail', () => {
  it('shows the header with type and status badges and a back link', async () => {
    const el = await render(() => of(detail));
    expect(el.querySelector('h1')?.textContent).toContain('Factura de proveedor');
    const header = el.querySelector('header')?.textContent ?? '';
    expect(header).toContain('P3');
    expect(header).toContain('En revisión');
    expect(header).toContain('Pendiente de sync');
    expect(header).toContain('JSON');
    expect(el.querySelector('a[href="/"]')?.textContent).toContain('Volver a la bandeja');
  });

  it('shows the extracted fields and Sin dato for missing values', async () => {
    const el = await render(() => of(detail));
    const text = el.textContent ?? '';
    expect(text).toContain('ACME');
    expect(text).toContain('Finanzas y cuentas a pagar');
    expect(text).toContain('500,00 ARS');
    expect(text).toContain('Sin dato');
  });

  it('shows every extra field found and the vendor metadata', async () => {
    const el = await render(() => of(detail));
    const extra = el.querySelector('[data-testid=additional-fields]')?.textContent ?? '';
    expect(extra).toContain('cuit');
    expect(extra).toContain('30-1');
    expect(extra).toContain('orden_compra');
    expect(extra).toContain('OC-77');
    const meta = el.querySelector('[data-testid=metadata]')?.textContent ?? '';
    expect(meta).toContain('canal');
    expect(meta).toContain('portal');
  });

  it('says so when the vendor sent no extra fields', async () => {
    const el = await render(() =>
      of({
        ...detail,
        metadata: {},
        result: { ...detail.result, extractedFields: { ...detail.result.extractedFields!, additionalFields: null } },
      }),
    );
    expect(el.querySelector('[data-testid=additional-fields]')).toBeNull();
    expect(el.querySelector('[data-testid=metadata]')).toBeNull();
    expect(el.textContent).toContain('El documento no trae otros campos.');
    expect(el.textContent).toContain('El proveedor no mandó campos extra.');
  });

  it('lists missing fields, warnings and suggested actions as suggestions only', async () => {
    const el = await render(() => of(detail));
    expect(el.querySelector('[data-testid=missing-fields]')?.textContent).toContain('Vencimiento');
    expect(el.querySelector('[data-testid=warnings]')?.textContent).toContain('La fecha de emisión es futura');
    const actions = el.querySelector('[data-testid=suggested-actions]')?.textContent ?? '';
    expect(actions).toContain('Registrar factura');
    expect(actions).toContain('Requiere aprobación');
    expect(actions).toContain('Necesita: Vencimiento');
    expect(el.textContent).toContain('Son solo sugerencias');
  });

  it('shows the original text in a mono block', async () => {
    const el = await render(() => of(detail));
    const block = el.querySelector('[data-testid=original]') as HTMLElement;
    expect(block.textContent).toBe('{"numero":"J-1","cuit":"30-1"}');
    expect(block.className).toContain('font-mono');
  });

  it('shows an alert when the document is not found', async () => {
    const el = await render(() => throwError(() => new Error('404')));
    expect(el.querySelector('[role=alert]')?.textContent).toContain('No encontramos el documento');
  });
});
