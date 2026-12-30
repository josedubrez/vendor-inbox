import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { MatSelectHarness } from '@angular/material/select/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { SubmitRequest, SubmitResponse } from './api.models';
import { SubmitDialog } from './submit-dialog';
import { VendorDocumentsService } from './vendor-documents.service';

const response = (overrides: Partial<SubmitResponse> = {}): SubmitResponse => ({
  id: '9',
  duplicate: false,
  format: 'JSON',
  processingStatus: 'CLASSIFIED',
  syncStatus: 'NOT_SYNCED',
  result: null,
  ...overrides,
});

function setup(submit: (request: SubmitRequest) => unknown) {
  const close = vi.fn();
  TestBed.configureTestingModule({
    imports: [SubmitDialog],
    providers: [
      provideRouter([]),
      { provide: VendorDocumentsService, useValue: { submit } },
      { provide: MatDialogRef, useValue: { close } },
    ],
  });
  const fixture = TestBed.createComponent(SubmitDialog);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const type = (selector: string, value: string, index = 0) => {
    const input = el.querySelectorAll(selector)[index] as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const send = () => (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
  const click = (text: string) =>
    (Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes(text)) as HTMLButtonElement).click();
  return { fixture, el, close, type, send, click };
}

async function chooseFormat(fixture: ComponentFixture<SubmitDialog>, text: string) {
  const loader = TestbedHarnessEnvironment.loader(fixture);
  const select = await loader.getHarness(MatSelectHarness);
  await select.open();
  await select.clickOptions({ text });
}

describe('SubmitDialog', () => {
  it('keeps submit disabled until vendor and text are filled', () => {
    const { el, type } = setup(() => of(response()));
    const submit = el.querySelector('button[type=submit]') as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
    type('input[name=vendorId]', 'acme');
    expect(submit.disabled).toBe(true);
    type('textarea[name=content]', 'FACTURA A');
    expect(submit.disabled).toBe(false);
  });

  it('sends the chosen format and every extra field the vendor adds', async () => {
    let sent: SubmitRequest | undefined;
    const { fixture, type, send, click, close } = setup((request) => {
      sent = request;
      return of(response());
    });
    type('input[name=vendorId]', 'acme');
    type('input[name=docType]', 'FACTURA');
    type('input[name=documentNumber]', 'A-1');
    type('textarea[name=content]', '{"numero":"A-1"}');
    await chooseFormat(fixture, 'JSON');
    click('Agregar campo');
    click('Agregar campo');
    fixture.detectChanges();
    type('input[name=extraKey]', 'cuit', 0);
    type('input[name=extraValue]', '30-1', 0);
    type('input[name=extraKey]', 'canal', 1);
    type('input[name=extraValue]', 'portal', 1);
    send();
    expect(sent).toEqual({
      vendorId: 'acme',
      docType: 'FACTURA',
      documentNumber: 'A-1',
      content: '{"numero":"A-1"}',
      format: 'JSON',
      metadata: { cuit: '30-1', canal: 'portal' },
    });
    expect(close).toHaveBeenCalledWith(response());
  });

  it('sends no format and no hints when auto-detect is selected, and ignores unnamed extra fields', () => {
    let sent: SubmitRequest | undefined;
    const { fixture, type, send, click } = setup((request) => {
      sent = request;
      return of(response());
    });
    type('input[name=vendorId]', ' acme ');
    type('textarea[name=content]', 'FACTURA A');
    click('Agregar campo');
    fixture.detectChanges();
    send();
    expect(sent).toEqual({
      vendorId: 'acme',
      docType: null,
      documentNumber: null,
      content: 'FACTURA A',
      format: null,
      metadata: {},
    });
  });

  it('removes an extra field', () => {
    const { fixture, el, click } = setup(() => of(response()));
    click('Agregar campo');
    fixture.detectChanges();
    expect(el.querySelectorAll('input[name=extraKey]').length).toBe(1);
    (el.querySelector('button[aria-label="Quitar campo"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelectorAll('input[name=extraKey]').length).toBe(0);
  });

  it('reports a duplicate without closing or clearing the text', () => {
    const { fixture, el, type, send, close } = setup(() => of(response({ duplicate: true })));
    type('input[name=vendorId]', 'acme');
    type('textarea[name=content]', 'FACTURA A');
    send();
    fixture.detectChanges();
    expect(el.querySelector('[role=status]')?.textContent).toContain('Este documento ya lo recibimos antes');
    expect(el.querySelector('[role=status] a')?.getAttribute('href')).toBe('/documentos/9');
    expect((el.querySelector('textarea[name=content]') as HTMLTextAreaElement).value).toBe('FACTURA A');
    expect(close).not.toHaveBeenCalled();
  });

  it('shows an alert when the submission is rejected', () => {
    const { fixture, el, type, send, close } = setup(() => throwError(() => new HttpErrorResponse({ status: 400 })));
    type('input[name=vendorId]', 'acme');
    type('textarea[name=content]', 'x');
    send();
    fixture.detectChanges();
    expect(el.querySelector('[role=alert]')?.textContent).toContain('Completá el proveedor y el documento');
    expect(close).not.toHaveBeenCalled();
  });

  it('loads a file into the text area and picks the format from its extension', async () => {
    const { fixture, el } = setup(() => of(response()));
    const file = new File(['{"numero":"A-1"}'], 'invoice.json', { type: 'application/json' });
    const input = el.querySelector('input[type=file]') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [file] });
    input.dispatchEvent(new Event('change'));
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect((el.querySelector('textarea[name=content]') as HTMLTextAreaElement).value).toBe('{"numero":"A-1"}');
    });
    const select = await TestbedHarnessEnvironment.loader(fixture).getHarness(MatSelectHarness);
    expect(await select.getValueText()).toBe('JSON');
  });
});
