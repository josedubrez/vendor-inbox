import { Component, inject, input, resource } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { priorityClass, processingClass, syncClass } from './badges';
import { VendorDocumentsService } from './vendor-documents.service';

@Component({
  selector: 'app-document-detail',
  imports: [RouterLink],
  template: `
    <a routerLink="/" class="text-sm underline">&larr; Back to inbox</a>
    @if (doc.isLoading()) {
      <p class="mt-4 text-sm text-slate-500">Loading…</p>
    } @else if (doc.error()) {
      <p class="mt-4 text-sm text-red-700" role="alert">Document not found.</p>
    } @else if (doc.value(); as d) {
      <div class="mt-4 grid gap-6 lg:grid-cols-2">
        <section class="space-y-4 rounded-lg border border-slate-200 bg-white p-4">
          <h2 class="text-base font-semibold">{{ d.result.docType ?? 'Unclassified' }}</h2>
          <div class="flex flex-wrap gap-2">
            <span [class]="priority(d.result.priority)">{{ d.result.priority ?? 'No priority' }}</span>
            <span [class]="processing(d.result.processingStatus)">{{ d.result.processingStatus }}</span>
            <span [class]="sync(d.result.syncStatus)">{{ d.result.syncStatus }}</span>
            <span class="inline-block rounded-full bg-violet-100 px-2 py-0.5 text-xs font-semibold text-violet-800">{{ d.format }}</span>
          </div>
          <dl class="grid grid-cols-[8rem_1fr] gap-y-1 text-sm">
            <dt class="text-slate-500">Vendor</dt>
            <dd>{{ d.vendorId }}</dd>
            <dt class="text-slate-500">Area</dt>
            <dd>{{ d.result.area ?? '—' }}</dd>
            <dt class="text-slate-500">Priority reason</dt>
            <dd>{{ d.result.priorityReason ?? '—' }}</dd>
            @if (d.result.extractedFields; as f) {
              <dt class="text-slate-500">Issuer</dt>
              <dd>{{ f.issuerName ?? '—' }}</dd>
              <dt class="text-slate-500">Number</dt>
              <dd>{{ f.documentNumber ?? '—' }}</dd>
              <dt class="text-slate-500">Issued</dt>
              <dd>{{ f.issueDate ?? '—' }}</dd>
              <dt class="text-slate-500">Due</dt>
              <dd>{{ f.dueDate ?? '—' }}</dd>
              <dt class="text-slate-500">Total</dt>
              <dd>{{ f.total ?? '—' }} {{ f.currency ?? '' }}</dd>
            }
          </dl>
          @if (entries(d.result.extractedFields?.additionalFields).length) {
            <div>
              <h3 class="text-sm font-semibold">Other fields found in the document</h3>
              <dl class="grid grid-cols-[10rem_1fr] gap-y-1 text-sm" data-testid="additional-fields">
                @for (e of entries(d.result.extractedFields?.additionalFields); track e[0]) {
                  <dt class="break-all text-slate-500">{{ e[0] }}</dt>
                  <dd class="break-all">{{ e[1] }}</dd>
                }
              </dl>
            </div>
          }
          @if (entries(d.metadata).length) {
            <div>
              <h3 class="text-sm font-semibold">Vendor metadata</h3>
              <dl class="grid grid-cols-[10rem_1fr] gap-y-1 text-sm" data-testid="metadata">
                @for (e of entries(d.metadata); track e[0]) {
                  <dt class="break-all text-slate-500">{{ e[0] }}</dt>
                  <dd class="break-all">{{ e[1] }}</dd>
                }
              </dl>
            </div>
          }
          @if (d.result.error) {
            <p class="rounded bg-red-50 p-2 text-sm text-red-800" role="alert">{{ d.result.error }}</p>
          }
          @if (d.result.missingFields.length) {
            <div>
              <h3 class="text-sm font-semibold">Missing fields</h3>
              <ul class="list-disc pl-5 text-sm">
                @for (m of d.result.missingFields; track m) {
                  <li>{{ m }}</li>
                }
              </ul>
            </div>
          }
          @if (d.result.validationWarnings.length) {
            <div>
              <h3 class="text-sm font-semibold">Warnings</h3>
              <ul class="list-disc pl-5 text-sm">
                @for (w of d.result.validationWarnings; track w) {
                  <li>{{ w }}</li>
                }
              </ul>
            </div>
          }
          <div>
            <h3 class="text-sm font-semibold">Suggested actions</h3>
            <p class="mb-1 text-xs text-slate-500">Suggestions only: nothing is executed in Phase 1.</p>
            <ul class="space-y-1 text-sm">
              @for (a of d.result.suggestedActions; track a.code) {
                <li class="rounded border border-slate-200 p-2">
                  {{ a.label }}
                  @if (a.requiresApproval) {
                    <span class="ml-1 text-xs text-amber-700">(requires approval)</span>
                  }
                  @if (a.missingParams.length) {
                    <span class="ml-1 text-xs text-slate-500">needs: {{ a.missingParams.join(', ') }}</span>
                  }
                </li>
              }
            </ul>
          </div>
        </section>
        <section class="rounded-lg border border-slate-200 bg-white p-4">
          <h2 class="mb-2 text-base font-semibold">Original text</h2>
          <pre class="whitespace-pre-wrap text-xs">{{ d.content }}</pre>
        </section>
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

  protected entries(values: Record<string, string> | null | undefined): [string, string][] {
    return values ? Object.entries(values) : [];
  }

  protected readonly priority = priorityClass;
  protected readonly processing = processingClass;
  protected readonly sync = syncClass;
}
