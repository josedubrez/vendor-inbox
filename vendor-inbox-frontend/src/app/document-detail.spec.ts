import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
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
      dueDate: '2099-02-01',
      subtotal: null,
      tax: null,
      total: 500,
      currency: 'ARS',
      additionalFields: { cuit: '30-1', orden_compra: 'OC-77' },
    },
    missingFields: [],
    validationWarnings: [],
    priority: 'P3',
    priorityReason: 'No urgency or validation issues',
    suggestedActions: [],
    processingStatus: 'CLASSIFIED',
    syncStatus: 'PENDING_SYNC',
    error: null,
  },
};

async function render(doc: Detail) {
  TestBed.configureTestingModule({
    imports: [DocumentDetail],
    providers: [provideRouter([]), { provide: VendorDocumentsService, useValue: { get: () => of(doc) } }],
  });
  const fixture = TestBed.createComponent(DocumentDetail);
  fixture.componentRef.setInput('id', '1');
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('DocumentDetail', () => {
  it('shows the format, every extra field found and the vendor metadata', async () => {
    const el = await render(detail);
    expect(el.textContent).toContain('JSON');
    const extra = el.querySelector('[data-testid=additional-fields]')?.textContent ?? '';
    expect(extra).toContain('cuit');
    expect(extra).toContain('30-1');
    expect(extra).toContain('orden_compra');
    expect(extra).toContain('OC-77');
    const meta = el.querySelector('[data-testid=metadata]')?.textContent ?? '';
    expect(meta).toContain('canal');
    expect(meta).toContain('portal');
  });

  it('hides the extra sections when the vendor sent none', async () => {
    const el = await render({
      ...detail,
      metadata: {},
      result: { ...detail.result, extractedFields: { ...detail.result.extractedFields!, additionalFields: null } },
    });
    expect(el.querySelector('[data-testid=additional-fields]')).toBeNull();
    expect(el.querySelector('[data-testid=metadata]')).toBeNull();
  });
});
