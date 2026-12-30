import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  CASH_REGISTER_RECORD_PAGE_SIZE,
  CashCoinItem,
  CashMovementItem,
  CashRegisterItem,
  CashRegisterRecordPage,
  CashRegisterPage,
  CashRegisterStatusFilter,
  CashSaleItem,
} from './cash-register.models';

@Injectable({ providedIn: 'root' })
export class CashRegisterService {
  private readonly http = inject(HttpClient);

  getPage(
    search: string,
    status: CashRegisterStatusFilter,
    page: number,
    pageSize: number,
  ): Observable<CashRegisterPage> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    const normalizedSearch = search.trim();
    if (normalizedSearch.length > 0) {
      params = params.set('search', normalizedSearch);
    }

    if (status !== 'all') {
      params = params.set('status', status);
    }

    return this.http.get<CashRegisterPage>(this.baseUrl(), { params });
  }

  getById(cashRegisterId: string): Observable<CashRegisterItem> {
    return this.http.get<CashRegisterItem>(
      `${this.baseUrl()}/${encodeURIComponent(cashRegisterId)}`,
    );
  }

  getSales(
    cashRegisterId: string,
    page = 1,
    pageSize = CASH_REGISTER_RECORD_PAGE_SIZE,
  ): Observable<CashRegisterRecordPage<CashSaleItem>> {
    return this.records('sales', cashRegisterId, page, pageSize);
  }

  getMovements(
    cashRegisterId: string,
    page = 1,
    pageSize = CASH_REGISTER_RECORD_PAGE_SIZE,
  ): Observable<CashRegisterRecordPage<CashMovementItem>> {
    return this.records('movements', cashRegisterId, page, pageSize);
  }

  getCoins(
    cashRegisterId: string,
    page = 1,
    pageSize = CASH_REGISTER_RECORD_PAGE_SIZE,
  ): Observable<CashRegisterRecordPage<CashCoinItem>> {
    return this.records('coins', cashRegisterId, page, pageSize);
  }

  correctCoin(
    cashRegisterId: string,
    coinId: string,
    correctedAmount: number,
  ): Observable<CashCoinItem> {
    return this.http.post<CashCoinItem>(
      `${this.baseUrl()}/${encodeURIComponent(cashRegisterId)}` +
        `/coins/${encodeURIComponent(coinId)}/correction`,
      { correctedAmount },
    );
  }

  private records<T>(
    resource: string,
    cashRegisterId: string,
    page: number,
    pageSize: number,
  ): Observable<CashRegisterRecordPage<T>> {
    const params = new HttpParams().set('page', page).set('pageSize', pageSize);
    return this.http.get<CashRegisterRecordPage<T>>(
      `${this.baseUrl()}/${encodeURIComponent(cashRegisterId)}/${resource}`,
      { params },
    );
  }

  private baseUrl(): string {
    return `${environment.apiBaseUrl}/cash-registers`;
  }
}
