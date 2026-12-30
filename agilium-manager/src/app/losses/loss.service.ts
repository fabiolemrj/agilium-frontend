import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  LossDetail,
  LossFilters,
  LossLookups,
  LossPage,
  LossProductOption,
  LossWriteRequest,
  LossWriteResponse,
} from './loss.models';

@Injectable({ providedIn: 'root' })
export class LossService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/losses`;

  getPage(
    search: string,
    page: number,
    pageSize: number,
    filters: LossFilters = {},
  ): Observable<LossPage> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    const normalizedSearch = search.trim();
    if (normalizedSearch.length > 0) {
      params = params.set('search', normalizedSearch);
    }

    if (filters.movement !== undefined) {
      params = params.set('movement', filters.movement);
    }

    if (filters.reason !== undefined) {
      params = params.set('reason', filters.reason);
    }

    if (filters.dateFrom) {
      params = params.set('dateFrom', filters.dateFrom);
    }

    if (filters.dateTo) {
      params = params.set('dateTo', filters.dateTo);
    }

    return this.http.get<LossPage>(this.baseUrl, { params });
  }

  getById(lossId: string): Observable<LossDetail> {
    return this.http.get<LossDetail>(`${this.baseUrl}/${encodeURIComponent(lossId)}`);
  }

  getLookups(): Observable<LossLookups> {
    return this.http.get<LossLookups>(`${this.baseUrl}/lookups`);
  }

  searchProducts(search: string): Observable<LossProductOption[]> {
    let params = new HttpParams();
    const normalizedSearch = search.trim();
    if (normalizedSearch.length > 0) {
      params = params.set('search', normalizedSearch);
    }

    return this.http.get<LossProductOption[]>(`${this.baseUrl}/product-options`, { params });
  }

  create(request: LossWriteRequest): Observable<LossWriteResponse> {
    return this.http.post<LossWriteResponse>(this.baseUrl, request);
  }

  update(lossId: string, request: LossWriteRequest): Observable<LossWriteResponse> {
    return this.http.put<LossWriteResponse>(
      `${this.baseUrl}/${encodeURIComponent(lossId)}`,
      request,
    );
  }

  delete(lossId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${encodeURIComponent(lossId)}`);
  }
}
