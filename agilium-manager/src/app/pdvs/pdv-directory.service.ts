import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  PdvDetail,
  PdvLookups,
  PdvPage,
  PdvWriteRequest,
} from './pdv-directory.models';

@Injectable({ providedIn: 'root' })
export class PdvDirectoryService {
  private readonly http = inject(HttpClient);

  getPage(
    search: string,
    page: number,
    pageSize: number,
    status?: number,
  ): Observable<PdvPage> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    const normalizedSearch = search.trim();
    if (normalizedSearch.length > 0) {
      params = params.set('search', normalizedSearch);
    }

    if (status !== undefined) {
      params = params.set('status', status);
    }

    return this.http.get<PdvPage>(this.baseUrl(), { params });
  }

  getLookups(): Observable<PdvLookups> {
    return this.http.get<PdvLookups>(`${this.baseUrl()}/lookups`);
  }

  getById(pdvId: string): Observable<PdvDetail> {
    return this.http.get<PdvDetail>(`${this.baseUrl()}/${encodeURIComponent(pdvId)}`);
  }

  create(request: PdvWriteRequest): Observable<{ id: string }> {
    return this.http.post<{ id: string }>(this.baseUrl(), request);
  }

  update(pdvId: string, request: PdvWriteRequest): Observable<{ id: string }> {
    return this.http.put<{ id: string }>(
      `${this.baseUrl()}/${encodeURIComponent(pdvId)}`,
      request,
    );
  }

  delete(pdvId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl()}/${encodeURIComponent(pdvId)}`);
  }

  detachMachine(pdvId: string): Observable<{ id: string }> {
    return this.http.post<{ id: string }>(
      `${this.baseUrl()}/${encodeURIComponent(pdvId)}/detach-machine`,
      null,
    );
  }

  private baseUrl(): string {
    return `${environment.apiBaseUrl}/pdvs`;
  }
}
