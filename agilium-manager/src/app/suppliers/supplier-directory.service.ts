import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  SupplierDetail,
  SupplierFilters,
  SupplierPage,
  SupplierWriteRequest,
} from './supplier-directory.models';

@Injectable({ providedIn: 'root' })
export class SupplierDirectoryService {
  private readonly http = inject(HttpClient);

  getPage(
    search: string,
    page: number,
    pageSize: number,
    filters: SupplierFilters = {},
  ): Observable<SupplierPage> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    const normalizedSearch = search.trim();
    if (normalizedSearch.length > 0) {
      params = params.set('search', normalizedSearch);
    }

    if (filters.status !== undefined) {
      params = params.set('status', filters.status);
    }

    if (filters.type) {
      params = params.set('type', filters.type);
    }

    return this.http.get<SupplierPage>(`${environment.apiBaseUrl}/suppliers`, { params });
  }

  getById(supplierId: string): Observable<SupplierDetail> {
    return this.http.get<SupplierDetail>(
      `${environment.apiBaseUrl}/suppliers/${encodeURIComponent(supplierId)}`,
    );
  }

  create(request: SupplierWriteRequest): Observable<{ id: string }> {
    return this.http.post<{ id: string }>(`${environment.apiBaseUrl}/suppliers`, request);
  }

  update(supplierId: string, request: SupplierWriteRequest): Observable<{ id: string }> {
    return this.http.put<{ id: string }>(
      `${environment.apiBaseUrl}/suppliers/${encodeURIComponent(supplierId)}`,
      request,
    );
  }

  delete(supplierId: string): Observable<void> {
    return this.http.delete<void>(
      `${environment.apiBaseUrl}/suppliers/${encodeURIComponent(supplierId)}`,
    );
  }
}
