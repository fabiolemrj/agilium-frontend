import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  SaleDetail,
  SaleFiscalInfo,
  SaleFilters,
  SaleItemPage,
  SalePage,
  SalePayment,
  SaleReceipt,
} from './sale.models';

@Injectable({ providedIn: 'root' })
export class SaleService {
  private readonly http = inject(HttpClient);

  getPage(
    search: string,
    page: number,
    pageSize: number,
    filters: SaleFilters = {},
  ): Observable<SalePage> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    const normalizedSearch = search.trim();
    if (normalizedSearch.length > 0) {
      params = params.set('search', normalizedSearch);
    }

    if (filters.status !== undefined) {
      params = params.set('status', filters.status);
    }

    if (filters.emission !== undefined) {
      params = params.set('emission', filters.emission);
    }

    if (filters.documentType !== undefined) {
      params = params.set('documentType', filters.documentType);
    }

    if (filters.from) {
      params = params.set('from', filters.from);
    }

    if (filters.to) {
      params = params.set('to', filters.to);
    }

    return this.http.get<SalePage>(`${environment.apiBaseUrl}/sales`, { params });
  }

  getById(saleId: string): Observable<SaleDetail> {
    return this.http.get<SaleDetail>(this.saleUrl(saleId));
  }

  getItems(
    saleId: string,
    search: string,
    page: number,
    pageSize: number,
  ): Observable<SaleItemPage> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    const normalizedSearch = search.trim();
    if (normalizedSearch.length > 0) {
      params = params.set('search', normalizedSearch);
    }

    return this.http.get<SaleItemPage>(`${this.saleUrl(saleId)}/items`, { params });
  }

  getPayments(saleId: string): Observable<SalePayment[]> {
    return this.http.get<SalePayment[]>(`${this.saleUrl(saleId)}/payments`);
  }

  getFiscal(saleId: string): Observable<SaleFiscalInfo> {
    return this.http.get<SaleFiscalInfo>(`${this.saleUrl(saleId)}/fiscal`);
  }

  getReceipt(saleId: string): Observable<SaleReceipt> {
    return this.http.get<SaleReceipt>(`${this.saleUrl(saleId)}/receipt`);
  }

  cancel(saleId: string, reason: string): Observable<{ id: string }> {
    return this.http.post<{ id: string }>(`${this.saleUrl(saleId)}/cancel`, { reason });
  }

  private saleUrl(saleId: string): string {
    return `${environment.apiBaseUrl}/sales/${encodeURIComponent(saleId)}`;
  }
}
