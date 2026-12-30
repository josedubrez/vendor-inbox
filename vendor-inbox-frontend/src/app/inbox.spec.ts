import { vi } from 'vitest';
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
    const submit = () => of({ id: '9', duplicate: true, format: 'TEXT', processingStatus: 'CLASSIFIED', syncStatus: 'NOT_SYNCED', result: null });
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

  it('sends the chosen format and every extra field the vendor adds', async () => {
    let sent: unknown;
    const submit = (req: unknown) => {
      sent = req;
      return of({ id: '1', duplicate: false, format: 'JSON', processingStatus: 'CLASSIFIED', syncStatus: 'NOT_SYNCED', result: null });
    };
    const { fixture, el } = setup({ list: () => of([]), submit } as never);
    await fixture.whenStable();
    const type = (selector: string, value: string, index = 0) => {
      const input = el.querySelectorAll(selector)[index] as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    type('input[name=vendorId]', 'acme');
    type('textarea[name=content]', '{"numero":"A-1"}');
    const select = el.querySelector('select[name=format]') as HTMLSelectElement;
    select.value = 'JSON';
    select.dispatchEvent(new Event('change'));
    for (let i = 0; i < 2; i++) {
      (Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Add field')) as HTMLButtonElement).click();
      fixture.detectChanges();
    }
    type('input[name=extraKey]', 'cuit', 0);
    type('input[name=extraValue]', '30-1', 0);
    type('input[name=extraKey]', 'canal', 1);
    type('input[name=extraValue]', 'portal', 1);
    fixture.detectChanges();
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    expect(sent).toMatchObject({
      vendorId: 'acme',
      content: '{"numero":"A-1"}',
      format: 'JSON',
      metadata: { cuit: '30-1', canal: 'portal' },
    });
  });

  it('sends no format when auto-detect is selected and ignores unnamed extra fields', async () => {
    let sent: { format: unknown; metadata: unknown } | undefined;
    const submit = (req: { format: unknown; metadata: unknown }) => {
      sent = req;
      return of({ id: '1', duplicate: false, format: 'TEXT', processingStatus: 'CLASSIFIED', syncStatus: 'NOT_SYNCED', result: null });
    };
    const { fixture, el } = setup({ list: () => of([]), submit } as never);
    await fixture.whenStable();
    const set = (selector: string, value: string) => {
      const input = el.querySelector(selector) as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    set('input[name=vendorId]', 'acme');
    set('textarea[name=content]', 'FACTURA A');
    (Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Add field')) as HTMLButtonElement).click();
    fixture.detectChanges();
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    expect(sent?.format).toBeNull();
    expect(sent?.metadata).toEqual({});
  });

  it('loads a file into the text area and picks the format from its extension', async () => {
    const { fixture, el } = setup({ list: () => of([]) });
    await fixture.whenStable();
    const file = new File(['{"numero":"A-1"}'], 'invoice.json', { type: 'application/json' });
    const input = el.querySelector('input[type=file]') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [file] });
    input.dispatchEvent(new Event('change'));
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect((el.querySelector('textarea[name=content]') as HTMLTextAreaElement).value).toBe('{"numero":"A-1"}');
    });
    expect((el.querySelector('select[name=format]') as HTMLSelectElement).value).toBe('JSON');
  });
});
