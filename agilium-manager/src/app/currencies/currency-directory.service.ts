import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { CurrencyItem, CurrencyPage, CurrencyWriteRequest } from './currency-directory.models';

@Injectable({ providedIn: 'root' })
export class CurrencyDirectoryService {
  private readonly http = inject(HttpClient);

  getPage(
    search: string,
    page: number,
    pageSize: number,
    status?: number,
  ): Observable<CurrencyPage> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    const normalizedSearch = search.trim();
    if (normalizedSearch.length > 0) {
      params = params.set('search', normalizedSearch);
    }

    if (status !== undefined) {
      params = params.set('status', status);
    }

    return this.http.get<CurrencyPage>(this.baseUrl(), { params });
  }

  getById(currencyId: string): Observable<CurrencyItem> {
    return this.http.get<CurrencyItem>(`${this.baseUrl()}/${encodeURIComponent(currencyId)}`);
  }

  create(request: CurrencyWriteRequest): Observable<{ id: string }> {
    return this.http.post<{ id: string }>(this.baseUrl(), request);
  }

  update(currencyId: string, request: CurrencyWriteRequest): Observable<{ id: string }> {
    return this.http.put<{ id: string }>(
      `${this.baseUrl()}/${encodeURIComponent(currencyId)}`,
      request,
    );
  }

  delete(currencyId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl()}/${encodeURIComponent(currencyId)}`);
  }

  private baseUrl(): string {
    return `${environment.apiBaseUrl}/currencies`;
  }
}
