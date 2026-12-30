import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReturnRecordsDialogComponent } from './return-records-dialog.component';

describe('ReturnRecordsDialogComponent', () => {
  let fixture: ComponentFixture<ReturnRecordsDialogComponent>;
  let httpTesting: HttpTestingController;
  let cancelled: boolean;

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function selectTab(tab: string): void {
    element().querySelector<HTMLButtonElement>(`[data-tab="${tab}"]`)!.click();
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReturnRecordsDialogComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    cancelled = false;
    fixture = TestBed.createComponent(ReturnRecordsDialogComponent);
    fixture.componentRef.setInput('returnId', '701');
    fixture.componentRef.setInput('returnLabel', '000072 — DESISTÊNCIA');
    fixture.componentInstance.cancelled.subscribe(() => (cancelled = true));
  });

  afterEach(() => httpTesting.verify());

  it('opens on the return items tab and lazily loads the other sublists', () => {
    fixture.detectChanges();
    expect(element().textContent).toContain('Sublistas da devolução');
    expect(element().textContent).toContain('000072 — DESISTÊNCIA');
    expect(element().querySelector('[data-records="loading"]')).not.toBeNull();

    httpTesting.expectOne('/api/v1/returns/701/items').flush([
      {
        id: '7101',
        saleItemId: '9102',
        saleSequence: 2,
        productCode: '000002',
        productName: 'Etanol Hidratado',
        quantity: 2,
        value: 21.5,
      },
    ]);
    fixture.detectChanges();
    expect(element().querySelector('[data-return-item="7101"]')?.textContent).toContain(
      'Etanol Hidratado',
    );

    selectTab('sale-items');
    httpTesting.expectOne('/api/v1/returns/701/sale-items').flush([
      {
        saleItemId: '9101',
        sequence: 1,
        productCode: '000001',
        productName: 'Gasolina Comum',
        soldQuantity: 10,
        soldTotal: 50,
        status: 1,
        returnedQuantity: 0,
        returnedValue: 0,
        selected: false,
      },
      {
        saleItemId: '9102',
        sequence: 2,
        productCode: '000002',
        productName: 'Etanol Hidratado',
        soldQuantity: 5,
        soldTotal: 50,
        status: 2,
        returnedQuantity: 2,
        returnedValue: 21.5,
        selected: true,
      },
    ]);
    fixture.detectChanges();
    const returnedRow = element().querySelector('[data-return-sale-item="9102"]')!;
    expect(returnedRow.textContent).toContain('Devolvido');
    expect(returnedRow.textContent).toContain('Etanol Hidratado');

    selectTab('voucher');
    httpTesting.expectOne('/api/v1/returns/701/voucher').flush({
      generated: true,
      voucher: {
        id: '951',
        code: '000005',
        barcode: '2404011234',
        type: 1,
        status: 1,
        value: 21.5,
        createdAt: '2024-04-01T16:00:00',
      },
    });
    fixture.detectChanges();
    const voucher = element().querySelector('[data-voucher]')!;
    expect(voucher.textContent).toContain('000005');
    expect(voucher.textContent).toContain('2404011234');
    expect(voucher.textContent).toContain('Vale Troca');
    expect(voucher.textContent).toContain('Ativo');

    selectTab('items');
    httpTesting.expectNone((candidate) => candidate.url === '/api/v1/returns/701/items');
    expect(element().querySelector('[data-return-item="7101"]')).not.toBeNull();
  });

  it('shows the empty states for an empty sublist and a return without voucher', () => {
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/returns/701/items').flush([]);
    fixture.detectChanges();
    expect(element().querySelector('[data-records="empty"]')?.textContent).toContain(
      'Nenhum item devolvido nesta devolução',
    );

    selectTab('voucher');
    httpTesting
      .expectOne('/api/v1/returns/701/voucher')
      .flush({ generated: false, voucher: null });
    fixture.detectChanges();
    expect(element().querySelector('[data-records="empty"]')?.textContent).toContain(
      'ainda não gerou vale troca',
    );
  });

  it('shows the error state and retries the active sublist', () => {
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/returns/701/items')
      .flush({ error: 'RETURN_DIRECTORY_UNAVAILABLE' }, { status: 503, statusText: 'Unavailable' });
    fixture.detectChanges();
    expect(element().querySelector('[data-records="error"]')?.textContent).toContain(
      'Não foi possível carregar os itens da devolução',
    );

    element().querySelector<HTMLButtonElement>('.secondary-button')!.click();
    fixture.detectChanges();
    httpTesting.expectOne('/api/v1/returns/701/items').flush([]);
    fixture.detectChanges();
    expect(element().querySelector('[data-records="empty"]')).not.toBeNull();
  });

  it('shows a forbidden state and closes on escape and backdrop', () => {
    fixture.detectChanges();
    httpTesting
      .expectOne('/api/v1/returns/701/items')
      .flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(element().querySelector('[data-records="forbidden"]')?.textContent).toContain(
      'Sem permissão para consultar os itens da devolução',
    );

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(cancelled).toBe(true);

    cancelled = false;
    fixture.detectChanges();
    element().querySelector<HTMLElement>('[data-modal="backdrop"]')!.click();
    expect(cancelled).toBe(true);
  });
});
