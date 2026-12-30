import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  FinancialCategoryItem,
  FinancialCategoryPage,
  FinancialCategoryWriteRequest,
} from './financial-category.models';

@Injectable({ providedIn: 'root' })
export class FinancialCategoryService {
  private readonly http = inject(HttpClient);

  getPage(
    search: string,
    page: number,
    pageSize: number,
    status?: number,
  ): Observable<FinancialCategoryPage> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    const normalizedSearch = search.trim();
    if (normalizedSearch.length > 0) {
      params = params.set('search', normalizedSearch);
    }

    if (status !== undefined) {
      params = params.set('status', status);
    }

    return this.http.get<FinancialCategoryPage>(this.baseUrl(), { params });
  }

  getById(categoryId: string): Observable<FinancialCategoryItem> {
    return this.http.get<FinancialCategoryItem>(
      `${this.baseUrl()}/${encodeURIComponent(categoryId)}`,
    );
  }

  create(request: FinancialCategoryWriteRequest): Observable<{ id: string }> {
    return this.http.post<{ id: string }>(this.baseUrl(), request);
  }

  update(
    categoryId: string,
    request: FinancialCategoryWriteRequest,
  ): Observable<{ id: string }> {
    return this.http.put<{ id: string }>(
      `${this.baseUrl()}/${encodeURIComponent(categoryId)}`,
      request,
    );
  }

  delete(categoryId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl()}/${encodeURIComponent(categoryId)}`);
  }

  private baseUrl(): string {
    return `${environment.apiBaseUrl}/finance/categories`;
  }
}
