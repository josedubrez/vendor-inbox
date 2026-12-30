import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DocumentSummary, SubmitResponse } from './api.models';
import { priorityClass, processingClass, syncClass } from './badges';
import { VendorDocumentsService } from './vendor-documents.service';

@Component({
  selector: 'app-inbox',
  imports: [RouterLink],
  template: `
    <div class="grid gap-6 lg:grid-cols-[22rem_1fr]">
      <section aria-labelledby="submit-title" class="rounded-lg border border-slate-200 bg-white p-4">
        <h2 id="submit-title" class="mb-3 text-base font-semibold">Submit a document</h2>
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
          <label class="block text-sm">
            <span class="font-medium">Document text</span>
            <textarea
              name="content"
              rows="8"
              class="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 font-mono text-xs"
              [value]="content()"
              (input)="content.set(value($event))"
            ></textarea>
          </label>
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

  protected readonly documents = signal<DocumentSummary[]>([]);
  protected readonly loadError = signal(false);
  protected readonly submitting = signal(false);
  protected readonly message = signal<{ text: string; error: boolean; id?: string } | null>(null);

  protected readonly vendorId = signal('');
  protected readonly docType = signal('');
  protected readonly documentNumber = signal('');
  protected readonly content = signal('');

  protected readonly priority = priorityClass;
  protected readonly processing = processingClass;
  protected readonly sync = syncClass;

  ngOnInit() {
    this.load();
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement | HTMLTextAreaElement).value;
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
    this.service
      .submit({
        vendorId: this.vendorId().trim(),
        docType: this.docType().trim() || null,
        documentNumber: this.documentNumber().trim() || null,
        content: this.content(),
      })
      .subscribe({
        next: (r: SubmitResponse) => {
          this.submitting.set(false);
          this.message.set({
            text: r.duplicate
              ? 'Duplicate: this document was already received, nothing was reprocessed.'
              : `Processed: ${r.processingStatus}.`,
            error: false,
            id: r.id,
          });
          if (!r.duplicate) {
            this.content.set('');
          }
          this.load();
        },
        error: (e: HttpErrorResponse) => {
          this.submitting.set(false);
          this.message.set({
            text: e.status === 400 ? 'Vendor ID and document text are required.' : 'Submission failed.',
            error: true,
          });
        },
      });
  }
}
