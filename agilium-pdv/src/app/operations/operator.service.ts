import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  CashClosePayload,
  CashMovementPayload,
  CashMovementResponse,
  CloseCashResponse,
  CloseTurnResponse,
  OpenCashResponse,
  OpenTurnResponse,
  OperatorStatus,
} from './operator.models';

@Injectable({ providedIn: 'root' })
export class OperatorService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/pdv`;

  getStatus(): Observable<OperatorStatus> {
    return this.http.get<OperatorStatus>(`${this.baseUrl}/operator/status`);
  }

  openTurn(): Observable<OpenTurnResponse> {
    return this.http.post<OpenTurnResponse>(`${this.baseUrl}/turno/abrir`, null);
  }

  closeTurn(observations?: string): Observable<CloseTurnResponse> {
    return this.http.post<CloseTurnResponse>(`${this.baseUrl}/turno/fechar`, {
      observations: observations ?? null,
    });
  }

  openCash(machineName: string): Observable<OpenCashResponse> {
    return this.http.post<OpenCashResponse>(`${this.baseUrl}/caixa/abrir`, { machineName });
  }

  closeCash(payload: CashClosePayload): Observable<CloseCashResponse> {
    return this.http.post<CloseCashResponse>(`${this.baseUrl}/caixa/fechar`, payload);
  }

  withdraw(payload: CashMovementPayload): Observable<CashMovementResponse> {
    return this.http.post<CashMovementResponse>(`${this.baseUrl}/caixa/sangria`, payload);
  }

  supply(payload: CashMovementPayload): Observable<CashMovementResponse> {
    return this.http.post<CashMovementResponse>(`${this.baseUrl}/caixa/suprimento`, payload);
  }
}
