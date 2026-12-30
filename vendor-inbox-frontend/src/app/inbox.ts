import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContentFormat, DocumentSummary, SubmitResponse } from './api.models';
import { priorityClass, processingClass, syncClass } from './badges';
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
  selector: 'app-inbox',
  imports: [RouterLink],
  template: `
    <div class="grid gap-6 lg:grid-cols-[26rem_1fr]">
      <section aria-labelledby="submit-title" class="rounded-lg border border-slate-200 bg-white p-4">
        <h2 id="submit-title" class="mb-1 text-base font-semibold">Submit a document</h2>
        <p class="mb-3 text-xs text-slate-500">
          Any vendor format works: paste text, JSON, XML or CSV, or load a file. Add any extra fields the vendor sends.
        </p>
        <form (submit)="submit($event)" class="space-y-3">
          <label class="block text-sm">
            <span class="font-medium">Vendor ID</span>
            <input
              name="vendorId"
              class="mt-1 w-full rounded border border-slate-300 px-2 py-1.5"
              [value]="vendorId()"
              (input)="vendorId.set(value($event))"
            />
          </label>
          <div class="grid grid-cols-2 gap-3">
            <label class="block text-sm">
              <span class="font-medium">Type hint</span>
              <input
                name="docType"
                placeholder="optional"
                class="mt-1 w-full rounded border border-slate-300 px-2 py-1.5"
                [value]="docType()"
                (input)="docType.set(value($event))"
              />
            </label>
            <label class="block text-sm">
              <span class="font-medium">Number</span>
              <input
                name="documentNumber"
                placeholder="optional"
                class="mt-1 w-full rounded border border-slate-300 px-2 py-1.5"
                [value]="documentNumber()"
                (input)="documentNumber.set(value($event))"
              />
            </label>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <label class="block text-sm">
              <span class="font-medium">Format</span>
              <select
                name="format"
                class="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5"
                [value]="format()"
                (change)="format.set(asFormat($event))"
              >
                @for (f of formats; track f) {
                  <option [value]="f" [selected]="f === format()">{{ f === 'AUTO' ? 'Auto-detect' : f }}</option>
                }
              </select>
            </label>
            <label class="block text-sm">
              <span class="font-medium">Load a file</span>
              <input
                type="file"
                name="file"
                accept=".json,.xml,.csv,.txt,text/*,application/json,application/xml"
                class="mt-1 w-full text-xs"
                (change)="loadFile($event)"
              />
            </label>
          </div>
          <label class="block text-sm">
            <span class="font-medium">Document</span>
            <textarea
              name="content"
              rows="8"
              class="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 font-mono text-xs"
              [value]="content()"
              (input)="content.set(value($event))"
            ></textarea>
          </label>

          <fieldset class="space-y-2">
            <legend class="text-sm font-medium">Extra vendor fields</legend>
            @for (e of extras(); track $index) {
              <div class="grid grid-cols-[1fr_1fr_auto] gap-2">
                <input
                  name="extraKey"
                  aria-label="Field name"
                  placeholder="name (e.g. cuit)"
                  class="rounded border border-slate-300 px-2 py-1 text-sm"
                  [value]="e.key"
                  (input)="setExtra($index, 'key', value($event))"
                />
                <input
                  name="extraValue"
                  aria-label="Field value"
                  placeholder="value"
                  class="rounded border border-slate-300 px-2 py-1 text-sm"
                  [value]="e.value"
                  (input)="setExtra($index, 'value', value($event))"
                />
                <button type="button" class="px-2 text-sm text-slate-500" aria-label="Remove field" (click)="removeExtra($index)">
                  &times;
                </button>
              </div>
            }
            <button type="button" class="text-sm underline" (click)="addExtra()">+ Add field</button>
          </fieldset>

          <button
            type="submit"
            [disabled]="submitting() || !vendorId().trim() || !content().trim()"
            class="w-full rounded bg-slate-900 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {{ submitting() ? 'Processing…' : 'Submit' }}
          </button>
        </form>
        @if (message(); as m) {
          <p class="mt-3 text-sm" [class.text-red-700]="m.error" role="status">
            {{ m.text }}
            @if (m.id) {
              <a class="underline" [routerLink]="['/documents', m.id]">View</a>
            }
          </p>
        }
      </section>

      <section aria-labelledby="list-title" class="rounded-lg border border-slate-200 bg-white p-4">
        <div class="mb-3 flex items-center justify-between">
          <h2 id="list-title" class="text-base font-semibold">Documents</h2>
          <button type="button" class="text-sm underline" (click)="load()">Refresh</button>
        </div>
        @if (loadError()) {
          <p class="text-sm text-red-700" role="alert">Could not load documents.</p>
        } @else if (documents().length === 0) {
          <p class="text-sm text-slate-500">No documents yet.</p>
        } @else {
          <table class="w-full text-left text-sm">
            <thead class="text-xs uppercase text-slate-500">
              <tr>
                <th class="py-2">Priority</th>
                <th>Vendor</th>
                <th>Number</th>
                <th>Type</th>
                <th>Processing</th>
                <th>Sync</th>
              </tr>
            </thead>
            <tbody>
              @for (d of documents(); track d.id) {
                <tr class="border-t border-slate-100">
                  <td class="py-2">
                    <span [class]="priority(d.priority)">{{ d.priority ?? '—' }}</span>
                  </td>
                  <td>
                    <a class="underline" [routerLink]="['/documents', d.id]">{{ d.vendorId }}</a>
                  </td>
                  <td>{{ d.documentNumber ?? '—' }}</td>
                  <td>{{ d.docType ?? 'Unclassified' }}</td>
                  <td><span [class]="processing(d.processingStatus)">{{ d.processingStatus }}</span></td>
                  <td><span [class]="sync(d.syncStatus)">{{ d.syncStatus }}</span></td>
                </tr>
              }
            </tbody>
          </table>
        }
      </section>
    </div>
  `,
})
export class Inbox implements OnInit {
  private readonly service = inject(VendorDocumentsService);

  protected readonly formats = FORMATS;
  protected readonly documents = signal<DocumentSummary[]>([]);
  protected readonly loadError = signal(false);
  protected readonly submitting = signal(false);
  protected readonly message = signal<{ text: string; error: boolean; id?: string } | null>(null);

  protected readonly vendorId = signal('');
  protected readonly docType = signal('');
  protected readonly documentNumber = signal('');
  protected readonly content = signal('');
  protected readonly format = signal<FormatChoice>('AUTO');
  protected readonly extras = signal<ExtraField[]>([]);

  protected readonly priority = priorityClass;
  protected readonly processing = processingClass;
  protected readonly sync = syncClass;

  ngOnInit() {
    this.load();
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement | HTMLTextAreaElement).value;
  }

  protected asFormat(event: Event): FormatChoice {
    return (event.target as HTMLSelectElement).value as FormatChoice;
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

  load() {
    this.service.list().subscribe({
      next: (docs) => {
        this.documents.set(docs);
        this.loadError.set(false);
      },
      error: () => this.loadError.set(true),
    });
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
        format: this.format() === 'AUTO' ? null : this.format() as ContentFormat,
        metadata,
      })
      .subscribe({
        next: (r: SubmitResponse) => {
          this.submitting.set(false);
          this.message.set({
            text: r.duplicate
              ? 'Duplicate: this document was already received, nothing was reprocessed.'
              : `Processed as ${r.format}: ${r.processingStatus}.`,
            error: false,
            id: r.id,
          });
          if (!r.duplicate) {
            this.content.set('');
            this.extras.set([]);
          }
          this.load();
        },
        error: (e: HttpErrorResponse) => {
          this.submitting.set(false);
          this.message.set({
            text: e.status === 400 ? 'Vendor ID and document are required, and the format must be valid.' : 'Submission failed.',
            error: true,
          });
        },
      });
  }
}
