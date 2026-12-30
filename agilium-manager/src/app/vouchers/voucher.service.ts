import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  VoucherClientOption,
  VoucherCoupon,
  VoucherDetail,
  VoucherFilters,
  VoucherPage,
  VoucherWriteRequest,
  VoucherWriteResponse,
} from './voucher.models';

@Injectable({ providedIn: 'root' })
export class VoucherService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/vouchers`;

  getPage(
    search: string,
    page: number,
    pageSize: number,
    filters: VoucherFilters = {},
  ): Observable<VoucherPage> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    const normalizedSearch = search.trim();
    if (normalizedSearch.length > 0) {
      params = params.set('search', normalizedSearch);
    }

    if (filters.status !== undefined) {
      params = params.set('status', filters.status);
    }

    if (filters.dateFrom) {
      params = params.set('dateFrom', filters.dateFrom);
    }

    if (filters.dateTo) {
      params = params.set('dateTo', filters.dateTo);
    }

    return this.http.get<VoucherPage>(this.baseUrl, { params });
  }

  getById(voucherId: string): Observable<VoucherDetail> {
    return this.http.get<VoucherDetail>(`${this.baseUrl}/${encodeURIComponent(voucherId)}`);
  }

  searchClients(search: string): Observable<VoucherClientOption[]> {
    let params = new HttpParams();
    const normalizedSearch = search.trim();
    if (normalizedSearch.length > 0) {
      params = params.set('search', normalizedSearch);
    }

    return this.http.get<VoucherClientOption[]>(`${this.baseUrl}/client-options`, { params });
  }

  getCoupon(voucherId: string): Observable<VoucherCoupon> {
    return this.http.get<VoucherCoupon>(
      `${this.baseUrl}/${encodeURIComponent(voucherId)}/coupon`,
    );
  }

  create(request: VoucherWriteRequest): Observable<VoucherWriteResponse> {
    return this.http.post<VoucherWriteResponse>(this.baseUrl, request);
  }

  update(voucherId: string, request: VoucherWriteRequest): Observable<VoucherWriteResponse> {
    return this.http.put<VoucherWriteResponse>(
      `${this.baseUrl}/${encodeURIComponent(voucherId)}`,
      request,
    );
  }

  cancel(voucherId: string): Observable<VoucherWriteResponse> {
    return this.http.post<VoucherWriteResponse>(
      `${this.baseUrl}/${encodeURIComponent(voucherId)}/cancel`,
      null,
    );
  }
}
