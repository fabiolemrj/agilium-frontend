import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  NFeImportPreview,
  NFeImportRequest,
  PurchaseDetail,
  PurchaseFilters,
  PurchaseFiscalInfo,
  PurchaseItemDetail,
  PurchaseLookups,
  PurchasePage,
  PurchasePendingProductsResult,
  PurchaseProductOption,
  PurchaseWriteRequest,
} from './purchase-directory.models';

@Injectable({ providedIn: 'root' })
export class PurchaseDirectoryService {
  private readonly http = inject(HttpClient);

  getPage(
    search: string,
    page: number,
    pageSize: number,
    filters: PurchaseFilters = {},
  ): Observable<PurchasePage> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    const normalizedSearch = search.trim();
    if (normalizedSearch.length > 0) {
      params = params.set('search', normalizedSearch);
    }

    if (filters.status !== undefined) {
      params = params.set('status', filters.status);
    }

    return this.http.get<PurchasePage>(`${environment.apiBaseUrl}/purchases`, { params });
  }

  getById(purchaseId: string): Observable<PurchaseDetail> {
    return this.http.get<PurchaseDetail>(this.purchaseUrl(purchaseId));
  }

  getItems(purchaseId: string): Observable<PurchaseItemDetail[]> {
    return this.http.get<PurchaseItemDetail[]>(`${this.purchaseUrl(purchaseId)}/items`);
  }

  getFiscal(purchaseId: string): Observable<PurchaseFiscalInfo> {
    return this.http.get<PurchaseFiscalInfo>(`${this.purchaseUrl(purchaseId)}/fiscal`);
  }

  getLookups(): Observable<PurchaseLookups> {
    return this.http.get<PurchaseLookups>(`${environment.apiBaseUrl}/purchases/lookups`);
  }

  searchProducts(search: string): Observable<PurchaseProductOption[]> {
    let params = new HttpParams();
    const normalizedSearch = search.trim();
    if (normalizedSearch.length > 0) {
      params = params.set('search', normalizedSearch);
    }

    return this.http.get<PurchaseProductOption[]>(
      `${environment.apiBaseUrl}/purchases/lookups/products`,
      { params },
    );
  }

  create(request: PurchaseWriteRequest): Observable<{ id: string }> {
    return this.http.post<{ id: string }>(`${environment.apiBaseUrl}/purchases`, request);
  }

  update(purchaseId: string, request: PurchaseWriteRequest): Observable<{ id: string }> {
    return this.http.put<{ id: string }>(this.purchaseUrl(purchaseId), request);
  }

  cancel(purchaseId: string): Observable<{ id: string }> {
    return this.http.post<{ id: string }>(`${this.purchaseUrl(purchaseId)}/cancel`, null);
  }

  realize(purchaseId: string): Observable<{ id: string }> {
    return this.http.post<{ id: string }>(`${this.purchaseUrl(purchaseId)}/realize`, null);
  }

  registerPendingProducts(purchaseId: string): Observable<PurchasePendingProductsResult> {
    return this.http.post<PurchasePendingProductsResult>(
      `${this.purchaseUrl(purchaseId)}/auto-products`,
      null,
    );
  }

  previewNFeImport(xml: string): Observable<NFeImportPreview> {
    return this.http.post<NFeImportPreview>(`${environment.apiBaseUrl}/purchases/import-nfe/preview`, {
      xml,
    });
  }

  importNFe(request: NFeImportRequest): Observable<{ id: string }> {
    return this.http.post<{ id: string }>(`${environment.apiBaseUrl}/purchases/import-nfe`, request);
  }

  manifest(purchaseId: string, status: number): Observable<{ id: string }> {
    return this.http.post<{ id: string }>(`${this.purchaseUrl(purchaseId)}/manifest`, { status });
  }

  private purchaseUrl(purchaseId: string): string {
    return `${environment.apiBaseUrl}/purchases/${encodeURIComponent(purchaseId)}`;
  }
}
