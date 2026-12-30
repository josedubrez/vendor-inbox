import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { VendorDocumentsService } from './vendor-documents.service';

describe('VendorDocumentsService', () => {
  let service: VendorDocumentsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(VendorDocumentsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('posts a submission to the vendor documents endpoint', () => {
    service.submit({ vendorId: 'v1', content: 'FACTURA' }).subscribe();
    const req = http.expectOne('/api/vendor-documents');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ vendorId: 'v1', content: 'FACTURA' });
    req.flush({});
  });

  it('lists documents and fetches one by id', () => {
    service.list().subscribe();
    http.expectOne({ method: 'GET', url: '/api/vendor-documents' }).flush([]);
    service.get('abc').subscribe();
    http.expectOne({ method: 'GET', url: '/api/vendor-documents/abc' }).flush({});
  });
});
