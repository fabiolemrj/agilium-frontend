import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  ProductClassificationConfig,
  ProductClassificationItem,
  ProductClassificationKind,
  ProductClassificationPage,
  ProductClassificationWriteRequest,
  productClassificationConfig,
} from './product-classification.models';

@Injectable({ providedIn: 'root' })
export class ProductClassificationService {
  private readonly http = inject(HttpClient);

  getPage(
    kind: ProductClassificationKind,
    search: string,
    page: number,
    pageSize: number,
    status?: number,
  ): Observable<ProductClassificationPage> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    const normalizedSearch = search.trim();
    if (normalizedSearch.length > 0) {
      params = params.set('search', normalizedSearch);
    }

    if (status !== undefined) {
      params = params.set('status', status);
    }

    return this.http.get<ProductClassificationPage>(this.baseUrl(kind), { params });
  }

  getById(
    kind: ProductClassificationKind,
    itemId: string,
  ): Observable<ProductClassificationItem> {
    return this.http.get<ProductClassificationItem>(
      `${this.baseUrl(kind)}/${encodeURIComponent(itemId)}`,
    );
  }

  create(
    kind: ProductClassificationKind,
    request: ProductClassificationWriteRequest,
  ): Observable<{ id: string }> {
    return this.http.post<{ id: string }>(this.baseUrl(kind), request);
  }

  update(
    kind: ProductClassificationKind,
    itemId: string,
    request: ProductClassificationWriteRequest,
  ): Observable<{ id: string }> {
    return this.http.put<{ id: string }>(
      `${this.baseUrl(kind)}/${encodeURIComponent(itemId)}`,
      request,
    );
  }

  delete(kind: ProductClassificationKind, itemId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl(kind)}/${encodeURIComponent(itemId)}`);
  }

  private baseUrl(kind: ProductClassificationKind): string {
    const config: ProductClassificationConfig = productClassificationConfig(kind);
    return `${environment.apiBaseUrl}${config.path}`;
  }
}
