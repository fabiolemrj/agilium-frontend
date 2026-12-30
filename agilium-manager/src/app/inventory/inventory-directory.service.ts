import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  InventoryCompositionPage,
  InventoryDetail,
  InventoryFilters,
  InventoryMovementPage,
  InventoryPage,
  InventoryProductPage,
  InventoryWriteRequest,
} from './inventory-directory.models';

@Injectable({ providedIn: 'root' })
export class InventoryDirectoryService {
  private readonly http = inject(HttpClient);

  getPage(
    search: string,
    page: number,
    pageSize: number,
    filters: InventoryFilters = {},
  ): Observable<InventoryPage> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    const normalizedSearch = search.trim();
    if (normalizedSearch.length > 0) {
      params = params.set('search', normalizedSearch);
    }

    if (filters.status !== undefined) {
      params = params.set('status', filters.status);
    }

    if (filters.type !== undefined) {
      params = params.set('type', filters.type);
    }

    return this.http.get<InventoryPage>(`${environment.apiBaseUrl}/inventory`, { params });
  }

  getById(stockId: string): Observable<InventoryDetail> {
    return this.http.get<InventoryDetail>(this.stockUrl(stockId));
  }

  create(request: InventoryWriteRequest): Observable<{ id: string }> {
    return this.http.post<{ id: string }>(`${environment.apiBaseUrl}/inventory`, request);
  }

  update(stockId: string, request: InventoryWriteRequest): Observable<{ id: string }> {
    return this.http.put<{ id: string }>(this.stockUrl(stockId), request);
  }

  delete(stockId: string): Observable<void> {
    return this.http.delete<void>(this.stockUrl(stockId));
  }

  getProducts(
    stockId: string,
    search: string,
    page: number,
    pageSize: number,
  ): Observable<InventoryProductPage> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    const normalizedSearch = search.trim();
    if (normalizedSearch.length > 0) {
      params = params.set('search', normalizedSearch);
    }

    return this.http.get<InventoryProductPage>(`${this.stockUrl(stockId)}/products`, { params });
  }

  getMovements(
    stockId: string,
    page: number,
    pageSize: number,
  ): Observable<InventoryMovementPage> {
    const params = new HttpParams().set('page', page).set('pageSize', pageSize);
    return this.http.get<InventoryMovementPage>(`${this.stockUrl(stockId)}/movements`, { params });
  }

  getComposition(
    stockId: string,
    page: number,
    pageSize: number,
  ): Observable<InventoryCompositionPage> {
    const params = new HttpParams().set('page', page).set('pageSize', pageSize);
    return this.http.get<InventoryCompositionPage>(`${this.stockUrl(stockId)}/composition`, {
      params,
    });
  }

  private stockUrl(stockId: string): string {
    return `${environment.apiBaseUrl}/inventory/${encodeURIComponent(stockId)}`;
  }
}
