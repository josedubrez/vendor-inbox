import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { DocumentDetail, DocumentSummary, SubmitRequest, SubmitResponse } from './api.models';

const BASE = '/api/vendor-documents';

@Injectable({ providedIn: 'root' })
export class VendorDocumentsService {
  private readonly http = inject(HttpClient);

  list() {
    return this.http.get<DocumentSummary[]>(BASE);
  }

  get(id: string) {
    return this.http.get<DocumentDetail>(`${BASE}/${id}`);
  }

  submit(request: SubmitRequest) {
    return this.http.post<SubmitResponse>(BASE, request);
  }
}
