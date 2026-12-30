import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { DocumentSummary } from './api.models';
import { Inbox } from './inbox';
import { VendorDocumentsService } from './vendor-documents.service';

const summary: DocumentSummary = {
  id: '1',
  vendorId: 'acme',
  documentNumber: '0001-100',
  docType: 'FACTURA_PROVEEDOR',
  area: 'FINANZAS_CUENTAS_A_PAGAR',
  priority: 'P2',
  processingStatus: 'NEEDS_REVIEW',
  syncStatus: 'NOT_SYNCED',
  createdAt: '2026-01-01T00:00:00Z',
};

function setup(service: Partial<VendorDocumentsService>) {
  TestBed.configureTestingModule({
    imports: [Inbox],
    providers: [provideRouter([]), { provide: VendorDocumentsService, useValue: service }],
  });
  const fixture = TestBed.createComponent(Inbox);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

describe('Inbox', () => {
  it('lists documents with their priority and both statuses', async () => {
    const { fixture, el } = setup({ list: () => of([summary]) });
    await fixture.whenStable();
    const text = el.textContent ?? '';
    expect(text).toContain('acme');
    expect(text).toContain('P2');
    expect(text).toContain('NEEDS_REVIEW');
    expect(text).toContain('NOT_SYNCED');
  });

  it('shows an empty state', async () => {
    const { fixture, el } = setup({ list: () => of([]) });
    await fixture.whenStable();
    expect(el.textContent).toContain('No documents yet.');
  });

  it('shows an error when loading fails', async () => {
    const { fixture, el } = setup({ list: () => throwError(() => new HttpErrorResponse({ status: 500 })) });
    await fixture.whenStable();
    expect(el.querySelector('[role=alert]')?.textContent).toContain('Could not load documents.');
  });

  it('keeps submit disabled until vendor and text are filled', async () => {
    const { fixture, el } = setup({ list: () => of([]) });
    await fixture.whenStable();
    const button = el.querySelector('button[type=submit]') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
  });

  it('reports a duplicate without clearing the text', async () => {
    const submit = () => of({ id: '9', duplicate: true, processingStatus: 'CLASSIFIED', syncStatus: 'NOT_SYNCED', result: null });
    const { fixture, el } = setup({ list: () => of([]), submit } as never);
    await fixture.whenStable();
    const set = (selector: string, value: string) => {
      const input = el.querySelector(selector) as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    set('input[name=vendorId]', 'acme');
    set('textarea[name=content]', 'FACTURA A');
    fixture.detectChanges();
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(el.querySelector('[role=status]')?.textContent).toContain('Duplicate');
    expect((el.querySelector('textarea[name=content]') as HTMLTextAreaElement).value).toBe('FACTURA A');
  });
});
