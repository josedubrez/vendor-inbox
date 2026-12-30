import { Component, computed, inject, resource } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { DocumentGrid } from './document-grid';
import { PageHeader } from './shared/page-header';
import { VendorDocumentsService } from './vendor-documents.service';

@Component({
  selector: 'app-documents',
  imports: [DocumentGrid, PageHeader],
  template: `
    <app-page-header title="Documentos" subtitle="Todos los documentos que recibimos de tus proveedores." />
    <app-document-grid
      [documents]="list()"
      [loading]="documents.isLoading()"
      [failed]="documents.error() !== undefined"
      (retry)="documents.reload()"
    />
  `,
})
export class Documents {
  private readonly service = inject(VendorDocumentsService);

  protected readonly documents = resource({
    loader: () => firstValueFrom(this.service.list()),
  });

  protected readonly list = computed(() => (this.documents.hasValue() ? this.documents.value() : []));
}
