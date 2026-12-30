import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { OperatorService } from './operator.service';

describe('OperatorService', () => {
  let service: OperatorService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(OperatorService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('reads the operator status', () => {
    service.getStatus().subscribe();
    const request = httpTesting.expectOne('/api/v1/pdv/operator/status');
    expect(request.request.method).toBe('GET');
    request.flush({ companyId: '1', userId: '9', funcId: null, turn: null, cash: null });
  });

  it('opens and closes the turn', () => {
    service.openTurn().subscribe();
    const openRequest = httpTesting.expectOne('/api/v1/pdv/turno/abrir');
    expect(openRequest.request.method).toBe('POST');
    expect(openRequest.request.body).toBeNull();
    openRequest.flush({ turnId: '100', number: 7, turnDate: '2026-12-30', openedAt: '2026-12-30 08:00:00', openedByUserId: '9' });

    service.closeTurn('Fechamento normal').subscribe();
    const closeRequest = httpTesting.expectOne('/api/v1/pdv/turno/fechar');
    expect(closeRequest.request.body).toEqual({ observations: 'Fechamento normal' });
    closeRequest.flush({ turnId: '100', number: 7 });

    service.closeTurn().subscribe();
    const emptyRequest = httpTesting.expectOne('/api/v1/pdv/turno/fechar');
    expect(emptyRequest.request.body).toEqual({ observations: null });
    emptyRequest.flush({ turnId: '100', number: 7 });
  });

  it('opens and closes the cash', () => {
    service.openCash('CAIXA-01').subscribe();
    const openRequest = httpTesting.expectOne('/api/v1/pdv/caixa/abrir');
    expect(openRequest.request.body).toEqual({ machineName: 'CAIXA-01' });
    openRequest.flush({ cashId: '300', turnId: '100', pdvId: '10', funcId: '11', number: 2392, openingAmount: 105, openingSupply: 0 });

    service
      .closeCash({
        finalWithdrawalAmount: 10,
        finalWithdrawalDescription: 'Sangria final',
        machineName: 'CAIXA-01',
      })
      .subscribe();
    const closeRequest = httpTesting.expectOne('/api/v1/pdv/caixa/fechar');
    expect(closeRequest.request.body).toEqual({
      finalWithdrawalAmount: 10,
      finalWithdrawalDescription: 'Sangria final',
      machineName: 'CAIXA-01',
    });
    closeRequest.flush({ cashId: '300', closingAmount: 95 });
  });

  it('registers withdrawal and supply movements', () => {
    service.withdraw({ amount: 25, description: 'Retirada', machineName: 'CAIXA-01' }).subscribe();
    const withdrawRequest = httpTesting.expectOne('/api/v1/pdv/caixa/sangria');
    expect(withdrawRequest.request.body).toEqual({
      amount: 25,
      description: 'Retirada',
      machineName: 'CAIXA-01',
    });
    withdrawRequest.flush({ movementId: '400', cashId: '300', type: 'withdrawal', amount: 25 });

    service.supply({ amount: 50, description: 'Reforço' }).subscribe();
    const supplyRequest = httpTesting.expectOne('/api/v1/pdv/caixa/suprimento');
    expect(supplyRequest.request.body).toEqual({ amount: 50, description: 'Reforço' });
    supplyRequest.flush({ movementId: '401', cashId: '300', type: 'supply', amount: 50 });
  });
});
