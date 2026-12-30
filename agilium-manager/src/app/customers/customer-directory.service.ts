import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  CustomerDetail,
  CustomerFilters,
  CustomerPage,
  CustomerWriteRequest,
} from './customer-directory.models';

@Injectable({ providedIn: 'root' })
export class CustomerDirectoryService {
  private readonly http = inject(HttpClient);

  getPage(
    search: string,
    page: number,
    pageSize: number,
    filters: CustomerFilters = {},
  ): Observable<CustomerPage> {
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

    return this.http.get<CustomerPage>(`${environment.apiBaseUrl}/clients`, { params });
  }

  getById(clientId: string): Observable<CustomerDetail> {
    return this.http.get<CustomerDetail>(
      `${environment.apiBaseUrl}/clients/${encodeURIComponent(clientId)}`,
    );
  }

  create(request: CustomerWriteRequest): Observable<{ id: string }> {
    return this.http.post<{ id: string }>(`${environment.apiBaseUrl}/clients`, request);
  }

  update(clientId: string, request: CustomerWriteRequest): Observable<{ id: string }> {
    return this.http.put<{ id: string }>(
      `${environment.apiBaseUrl}/clients/${encodeURIComponent(clientId)}`,
      request,
    );
  }

  delete(clientId: string): Observable<void> {
    return this.http.delete<void>(
      `${environment.apiBaseUrl}/clients/${encodeURIComponent(clientId)}`,
    );
  }
}
