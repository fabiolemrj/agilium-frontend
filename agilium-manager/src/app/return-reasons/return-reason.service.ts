import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  ReturnReasonItem,
  ReturnReasonPage,
  ReturnReasonWriteRequest,
} from './return-reason.models';

@Injectable({ providedIn: 'root' })
export class ReturnReasonService {
  private readonly http = inject(HttpClient);

  getPage(
    search: string,
    page: number,
    pageSize: number,
    status?: number,
  ): Observable<ReturnReasonPage> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    const normalizedSearch = search.trim();
    if (normalizedSearch.length > 0) {
      params = params.set('search', normalizedSearch);
    }

    if (status !== undefined) {
      params = params.set('status', status);
    }

    return this.http.get<ReturnReasonPage>(this.baseUrl(), { params });
  }

  getById(reasonId: string): Observable<ReturnReasonItem> {
    return this.http.get<ReturnReasonItem>(`${this.baseUrl()}/${encodeURIComponent(reasonId)}`);
  }

  create(request: ReturnReasonWriteRequest): Observable<{ id: string }> {
    return this.http.post<{ id: string }>(this.baseUrl(), request);
  }

  update(reasonId: string, request: ReturnReasonWriteRequest): Observable<{ id: string }> {
    return this.http.put<{ id: string }>(
      `${this.baseUrl()}/${encodeURIComponent(reasonId)}`,
      request,
    );
  }

  delete(reasonId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl()}/${encodeURIComponent(reasonId)}`);
  }

  private baseUrl(): string {
    return `${environment.apiBaseUrl}/returns/reasons`;
  }
}
