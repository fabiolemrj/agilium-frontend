import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { PdvPage } from './pdv-directory.models';
import { PdvDirectoryService } from './pdv-directory.service';

describe('PdvDirectoryService', () => {
  let service: PdvDirectoryService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(PdvDirectoryService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('lists pdvs with trimmed search, status and pagination', () => {
    let page: PdvPage | undefined;
    service.getPage('  pdv001  ', 2, 20, 1).subscribe((value) => (page = value));

    const request = httpTesting.expectOne(
      '/api/v1/pdvs?page=2&pageSize=20&search=pdv001&status=1',
    );
    expect(request.request.method).toBe('GET');
    request.flush({ items: [], page: 2, pageSize: 20, totalCount: 0 });

    expect(page).toEqual({ items: [], page: 2, pageSize: 20, totalCount: 0 });
  });

  it('omits empty search and undefined status from the query string', () => {
    service.getPage('   ', 1, 20).subscribe();

    const request = httpTesting.expectOne('/api/v1/pdvs?page=1&pageSize=20');
    expect(request.request.params.has('search')).toBe(false);
    expect(request.request.params.has('status')).toBe(false);
    request.flush({ items: [], page: 1, pageSize: 20, totalCount: 0 });
  });

  it('loads the stock lookups used by the form combos', () => {
    let names: string[] | undefined;
    service.getLookups().subscribe((value) => (names = value.stocks.map((stock) => stock.name)));

    const request = httpTesting.expectOne('/api/v1/pdvs/lookups');
    expect(request.request.method).toBe('GET');
    request.flush({ stocks: [{ id: '501', name: 'Principal' }] });

    expect(names).toEqual(['Principal']);
  });

  it('creates, loads, updates, deletes and detaches the machine', () => {
    const payload = {
      code: null,
      name: 'PDV900',
      status: 1,
      stockId: '501',
      certificatePath: null,
      certificatePassword: null,
      printerName: null,
      printerPort: null,
      usesDrawer: 0,
      scaleModel: -1,
      scaleHandshake: -1,
      scaleParity: -1,
      scaleStopBits: -1,
      scaleDataBits: 0,
      scaleBaudRate: 0,
      scalePort: null,
    };

    let created: { id: string } | undefined;
    service.create(payload).subscribe((value) => (created = value));
    const postRequest = httpTesting.expectOne('/api/v1/pdvs');
    expect(postRequest.request.method).toBe('POST');
    expect(postRequest.request.body).toEqual(payload);
    postRequest.flush({ id: '6100' });
    expect(created).toEqual({ id: '6100' });

    service.getById('6001').subscribe();
    const getRequest = httpTesting.expectOne('/api/v1/pdvs/6001');
    expect(getRequest.request.method).toBe('GET');
    getRequest.flush({
      pdvId: '6001',
      code: '000001',
      name: 'PDV001',
      status: 1,
      stockId: '501',
      stockName: 'Principal',
      machineName: 'MAQ-A',
      certificatePath: null,
      hasCertificatePassword: false,
      printerName: null,
      printerPort: null,
      usesDrawer: 0,
      scaleModel: -1,
      scaleHandshake: -1,
      scaleParity: -1,
      scaleStopBits: -1,
      scaleDataBits: 0,
      scaleBaudRate: 0,
      scalePort: null,
    });

    service.update('6001', payload).subscribe();
    const putRequest = httpTesting.expectOne('/api/v1/pdvs/6001');
    expect(putRequest.request.method).toBe('PUT');
    expect(putRequest.request.body).toEqual(payload);
    putRequest.flush({ id: '6001' });

    service.delete('6001').subscribe();
    const deleteRequest = httpTesting.expectOne('/api/v1/pdvs/6001');
    expect(deleteRequest.request.method).toBe('DELETE');
    deleteRequest.flush(null);

    service.detachMachine('6001').subscribe();
    const detachRequest = httpTesting.expectOne('/api/v1/pdvs/6001/detach-machine');
    expect(detachRequest.request.method).toBe('POST');
    detachRequest.flush({ id: '6001' });
  });
});
