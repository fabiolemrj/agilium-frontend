import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ShiftItem, ShiftPage, ShiftWriteResult } from './shift.models';
import { ShiftService } from './shift.service';

describe('ShiftService', () => {
  let service: ShiftService;
  let httpTesting: HttpTestingController;

  const openShift = {
    id: '9101',
    number: 12,
    date: '2026-12-27',
    openedAt: '2026-12-27T07:00:00',
    closedAt: null,
    companyName: 'Empresa Teste',
    openedBy: 'ana',
    closedBy: null,
    notes: null,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ShiftService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  const emptyPage: ShiftPage = { items: [], page: 1, pageSize: 20, totalCount: 0 };

  it('lists shifts with search, date range and pagination', () => {
    let page: ShiftPage | undefined;
    service.getPage(' ana ', '2026-12-01', '2026-12-31', 2, 20).subscribe((value) => (page = value));

    const request = httpTesting.expectOne(
      '/api/v1/shifts?page=2&pageSize=20&search=ana&dateFrom=2026-12-01&dateTo=2026-12-31',
    );
    expect(request.request.method).toBe('GET');
    request.flush(emptyPage);

    expect(page).toEqual(emptyPage);
  });

  it('omits empty filters', () => {
    service.getPage('   ', '', '', 1, 20).subscribe();

    const request = httpTesting.expectOne('/api/v1/shifts?page=1&pageSize=20');
    expect(request.request.params.has('search')).toBe(false);
    expect(request.request.params.has('dateFrom')).toBe(false);
    expect(request.request.params.has('dateTo')).toBe(false);
    request.flush(emptyPage);
  });

  it('reads the open shift of the company', () => {
    let shift: ShiftItem | undefined;
    service.getOpen().subscribe((value) => (shift = value));

    const request = httpTesting.expectOne('/api/v1/shifts/open');
    expect(request.request.method).toBe('GET');
    request.flush({ ...openShift });

    expect(shift?.id).toBe('9101');
  });

  it('opens a shift with an empty body', () => {
    let result: ShiftWriteResult | undefined;
    service.openShift().subscribe((value) => (result = value));

    const request = httpTesting.expectOne('/api/v1/shifts/open');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toBeNull();
    request.flush({ id: '9200', number: 13 });

    expect(result).toEqual({ id: '9200', number: 13 });
  });

  it('closes a shift trimming the observations', () => {
    let result: ShiftWriteResult | undefined;
    service.closeShift('9101', '  Fechamento manual  ').subscribe((value) => (result = value));

    const request = httpTesting.expectOne('/api/v1/shifts/9101/close');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ observations: 'Fechamento manual' });
    request.flush({ id: '9101', number: 12 });

    expect(result).toEqual({ id: '9101', number: 12 });
  });

  it('sends null observations when the text is blank', () => {
    service.closeShift('9101', '   ').subscribe();

    const request = httpTesting.expectOne('/api/v1/shifts/9101/close');
    expect(request.request.body).toEqual({ observations: null });
    request.flush({ id: '9101', number: 12 });
  });
});
