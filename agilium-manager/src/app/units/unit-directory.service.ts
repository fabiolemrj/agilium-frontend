import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { UnitDetail, UnitFilters, UnitPage, UnitWriteRequest } from './unit-directory.models';

@Injectable({ providedIn: 'root' })
export class UnitDirectoryService {
  private readonly http = inject(HttpClient);

  getPage(
    search: string,
    page: number,
    pageSize: number,
    filters: UnitFilters = {},
  ): Observable<UnitPage> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    const normalizedSearch = search.trim();
    if (normalizedSearch.length > 0) {
      params = params.set('search', normalizedSearch);
    }

    if (filters.status !== undefined) {
      params = params.set('status', filters.status);
    }

    return this.http.get<UnitPage>(`${environment.apiBaseUrl}/units`, { params });
  }

  getById(unitId: string): Observable<UnitDetail> {
    return this.http.get<UnitDetail>(
      `${environment.apiBaseUrl}/units/${encodeURIComponent(unitId)}`,
    );
  }

  create(request: UnitWriteRequest): Observable<{ id: string }> {
    return this.http.post<{ id: string }>(`${environment.apiBaseUrl}/units`, request);
  }

  update(unitId: string, request: UnitWriteRequest): Observable<{ id: string }> {
    return this.http.put<{ id: string }>(
      `${environment.apiBaseUrl}/units/${encodeURIComponent(unitId)}`,
      request,
    );
  }

  delete(unitId: string): Observable<void> {
    return this.http.delete<void>(
      `${environment.apiBaseUrl}/units/${encodeURIComponent(unitId)}`,
    );
  }
}
