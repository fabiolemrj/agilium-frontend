import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  ReturnDetail,
  ReturnFilters,
  ReturnItem,
  ReturnLookups,
  ReturnPage,
  ReturnSaleItem,
  ReturnSaleItems,
  ReturnVoucherInfo,
  ReturnVoucherResult,
  ReturnWriteRequest,
} from './return-directory.models';

@Injectable({ providedIn: 'root' })
export class ReturnDirectoryService {
  private readonly http = inject(HttpClient);

  getPage(
    search: string,
    page: number,
    pageSize: number,
    filters: ReturnFilters = {},
  ): Observable<ReturnPage> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    const normalizedSearch = search.trim();
    if (normalizedSearch.length > 0) {
      params = params.set('search', normalizedSearch);
    }

    if (filters.status !== undefined) {
      params = params.set('status', filters.status);
    }

    return this.http.get<ReturnPage>(`${environment.apiBaseUrl}/returns`, { params });
  }

  getById(returnId: string): Observable<ReturnDetail> {
    return this.http.get<ReturnDetail>(this.returnUrl(returnId));
  }

  getLookups(date: string | null): Observable<ReturnLookups> {
    let params = new HttpParams();
    if (date !== null && date.trim().length > 0) {
      params = params.set('date', date.trim());
    }

    return this.http.get<ReturnLookups>(`${environment.apiBaseUrl}/returns/lookups`, { params });
  }

  getSaleItems(saleId: string): Observable<ReturnSaleItems> {
    return this.http.get<ReturnSaleItems>(
      `${environment.apiBaseUrl}/returns/sales/${encodeURIComponent(saleId)}/items`,
    );
  }

  getItems(returnId: string): Observable<ReturnItem[]> {
    return this.http.get<ReturnItem[]>(`${this.returnUrl(returnId)}/items`);
  }

  getSaleItemList(returnId: string): Observable<ReturnSaleItem[]> {
    return this.http.get<ReturnSaleItem[]>(`${this.returnUrl(returnId)}/sale-items`);
  }

  getVoucher(returnId: string): Observable<ReturnVoucherInfo> {
    return this.http.get<ReturnVoucherInfo>(`${this.returnUrl(returnId)}/voucher`);
  }

  create(request: ReturnWriteRequest): Observable<{ id: string }> {
    return this.http.post<{ id: string }>(`${environment.apiBaseUrl}/returns`, request);
  }

  update(returnId: string, request: ReturnWriteRequest): Observable<{ id: string }> {
    return this.http.put<{ id: string }>(this.returnUrl(returnId), request);
  }

  cancel(returnId: string): Observable<{ id: string }> {
    return this.http.post<{ id: string }>(`${this.returnUrl(returnId)}/cancel`, null);
  }

  realize(returnId: string): Observable<{ id: string }> {
    return this.http.post<{ id: string }>(`${this.returnUrl(returnId)}/realize`, null);
  }

  generateVoucher(returnId: string): Observable<ReturnVoucherResult> {
    return this.http.post<ReturnVoucherResult>(`${this.returnUrl(returnId)}/voucher`, null);
  }

  private returnUrl(returnId: string): string {
    return `${environment.apiBaseUrl}/returns/${encodeURIComponent(returnId)}`;
  }
}
