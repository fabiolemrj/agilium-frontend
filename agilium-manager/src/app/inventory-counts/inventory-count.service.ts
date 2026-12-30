import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  InventoryCountDetail,
  InventoryCountFilters,
  InventoryCountItemPage,
  InventoryCountLookups,
  InventoryCountPage,
  InventoryCountProductOption,
  InventoryCountWriteRequest,
  InventoryCountWriteResponse,
} from './inventory-count.models';

@Injectable({ providedIn: 'root' })
export class InventoryCountService {
  private readonly http = inject(HttpClient);

  getPage(
    search: string,
    page: number,
    pageSize: number,
    filters: InventoryCountFilters = {},
  ): Observable<InventoryCountPage> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    const normalizedSearch = search.trim();
    if (normalizedSearch.length > 0) {
      params = params.set('search', normalizedSearch);
    }

    if (filters.status !== undefined) {
      params = params.set('status', filters.status);
    }

    return this.http.get<InventoryCountPage>(`${environment.apiBaseUrl}/inventory-counts`, {
      params,
    });
  }

  getLookups(): Observable<InventoryCountLookups> {
    return this.http.get<InventoryCountLookups>(`${environment.apiBaseUrl}/inventory-counts/lookups`);
  }

  getById(countId: string): Observable<InventoryCountDetail> {
    return this.http.get<InventoryCountDetail>(this.countUrl(countId));
  }

  getItems(
    countId: string,
    search: string,
    page: number,
    pageSize: number,
  ): Observable<InventoryCountItemPage> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    const normalizedSearch = search.trim();
    if (normalizedSearch.length > 0) {
      params = params.set('search', normalizedSearch);
    }

    return this.http.get<InventoryCountItemPage>(`${this.countUrl(countId)}/items`, { params });
  }

  getProductOptions(
    countId: string,
    search: string,
    groupId: string | null,
  ): Observable<InventoryCountProductOption[]> {
    let params = new HttpParams();
    const normalizedSearch = search.trim();
    if (normalizedSearch.length > 0) {
      params = params.set('search', normalizedSearch);
    }

    if (groupId !== null && groupId.length > 0) {
      params = params.set('groupId', groupId);
    }

    return this.http.get<InventoryCountProductOption[]>(`${this.countUrl(countId)}/product-options`, {
      params,
    });
  }

  create(request: InventoryCountWriteRequest): Observable<InventoryCountWriteResponse> {
    return this.http.post<InventoryCountWriteResponse>(
      `${environment.apiBaseUrl}/inventory-counts`,
      request,
    );
  }

  update(
    countId: string,
    request: InventoryCountWriteRequest,
  ): Observable<InventoryCountWriteResponse> {
    return this.http.put<InventoryCountWriteResponse>(this.countUrl(countId), request);
  }

  cancel(countId: string): Observable<InventoryCountWriteResponse> {
    return this.http.post<InventoryCountWriteResponse>(`${this.countUrl(countId)}/cancel`, null);
  }

  start(countId: string): Observable<InventoryCountWriteResponse> {
    return this.http.post<InventoryCountWriteResponse>(`${this.countUrl(countId)}/start`, null);
  }

  refreshStock(countId: string): Observable<InventoryCountWriteResponse> {
    return this.http.post<InventoryCountWriteResponse>(
      `${this.countUrl(countId)}/refresh-stock`,
      null,
    );
  }

  finish(countId: string): Observable<InventoryCountWriteResponse> {
    return this.http.post<InventoryCountWriteResponse>(`${this.countUrl(countId)}/finish`, null);
  }

  addItems(countId: string, productIds: string[]): Observable<InventoryCountWriteResponse> {
    return this.http.post<InventoryCountWriteResponse>(`${this.countUrl(countId)}/items`, {
      productIds,
    });
  }

  addStockItems(countId: string): Observable<InventoryCountWriteResponse> {
    return this.http.post<InventoryCountWriteResponse>(
      `${this.countUrl(countId)}/items/from-stock`,
      null,
    );
  }

  updateItem(
    countId: string,
    itemId: string,
    quantity: number,
  ): Observable<InventoryCountWriteResponse> {
    return this.http.put<InventoryCountWriteResponse>(
      `${this.countUrl(countId)}/items/${encodeURIComponent(itemId)}`,
      { quantity },
    );
  }

  removeItem(countId: string, itemId: string): Observable<InventoryCountWriteResponse> {
    return this.http.delete<InventoryCountWriteResponse>(
      `${this.countUrl(countId)}/items/${encodeURIComponent(itemId)}`,
    );
  }

  private countUrl(countId: string): string {
    return `${environment.apiBaseUrl}/inventory-counts/${encodeURIComponent(countId)}`;
  }
}
