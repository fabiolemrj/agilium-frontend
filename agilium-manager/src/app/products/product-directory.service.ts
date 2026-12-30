import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  ProductBarcode,
  ProductClientPrice,
  ProductClientPriceLookup,
  ProductClientPriceWriteRequest,
  ProductDetail,
  ProductFilters,
  ProductLookups,
  ProductPage,
  ProductPhoto,
  ProductPhotoWriteRequest,
  ProductPriceHistoryEntry,
  ProductStockMovement,
  ProductWriteRequest,
} from './product-directory.models';

@Injectable({ providedIn: 'root' })
export class ProductDirectoryService {
  private readonly http = inject(HttpClient);

  getPage(
    search: string,
    page: number,
    pageSize: number,
    filters: ProductFilters = {},
  ): Observable<ProductPage> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    const normalizedSearch = search.trim();
    if (normalizedSearch.length > 0) {
      params = params.set('search', normalizedSearch);
    }

    if (filters.status !== undefined) {
      params = params.set('status', filters.status);
    }

    const groupId = filters.groupId?.trim();
    if (groupId) {
      params = params.set('groupId', groupId);
    }

    return this.http.get<ProductPage>(`${environment.apiBaseUrl}/products`, { params });
  }

  getById(productId: string): Observable<ProductDetail> {
    return this.http.get<ProductDetail>(
      `${environment.apiBaseUrl}/products/${encodeURIComponent(productId)}`,
    );
  }

  getLookups(): Observable<ProductLookups> {
    return this.http.get<ProductLookups>(`${environment.apiBaseUrl}/products/lookups`);
  }

  create(request: ProductWriteRequest): Observable<{ id: string }> {
    return this.http.post<{ id: string }>(`${environment.apiBaseUrl}/products`, request);
  }

  update(productId: string, request: ProductWriteRequest): Observable<{ id: string }> {
    return this.http.put<{ id: string }>(
      `${environment.apiBaseUrl}/products/${encodeURIComponent(productId)}`,
      request,
    );
  }

  delete(productId: string): Observable<void> {
    return this.http.delete<void>(
      `${environment.apiBaseUrl}/products/${encodeURIComponent(productId)}`,
    );
  }

  getBarcodes(productId: string): Observable<ProductBarcode[]> {
    return this.http.get<ProductBarcode[]>(
      `${environment.apiBaseUrl}/products/${encodeURIComponent(productId)}/barcodes`,
    );
  }

  addBarcode(productId: string, code: string): Observable<{ id: string }> {
    return this.http.post<{ id: string }>(
      `${environment.apiBaseUrl}/products/${encodeURIComponent(productId)}/barcodes`,
      { code },
    );
  }

  deleteBarcode(productId: string, barcodeId: string): Observable<void> {
    return this.http.delete<void>(
      `${environment.apiBaseUrl}/products/${encodeURIComponent(productId)}/barcodes/${encodeURIComponent(barcodeId)}`,
    );
  }

  getPhotos(productId: string): Observable<ProductPhoto[]> {
    return this.http.get<ProductPhoto[]>(
      `${environment.apiBaseUrl}/products/${encodeURIComponent(productId)}/photos`,
    );
  }

  getPhotoContent(productId: string, photoId: string): Observable<ArrayBuffer> {
    return this.http.get(
      `${environment.apiBaseUrl}/products/${encodeURIComponent(productId)}/photos/${encodeURIComponent(photoId)}/content`,
      { responseType: 'arraybuffer' },
    );
  }

  addPhoto(productId: string, request: ProductPhotoWriteRequest): Observable<{ id: string }> {
    return this.http.post<{ id: string }>(
      `${environment.apiBaseUrl}/products/${encodeURIComponent(productId)}/photos`,
      request,
    );
  }

  updatePhoto(
    productId: string,
    photoId: string,
    request: ProductPhotoWriteRequest,
  ): Observable<{ id: string }> {
    return this.http.put<{ id: string }>(
      `${environment.apiBaseUrl}/products/${encodeURIComponent(productId)}/photos/${encodeURIComponent(photoId)}`,
      request,
    );
  }

  deletePhoto(productId: string, photoId: string): Observable<void> {
    return this.http.delete<void>(
      `${environment.apiBaseUrl}/products/${encodeURIComponent(productId)}/photos/${encodeURIComponent(photoId)}`,
    );
  }

  getStockMovements(productId: string): Observable<ProductStockMovement[]> {
    return this.http.get<ProductStockMovement[]>(
      `${environment.apiBaseUrl}/products/${encodeURIComponent(productId)}/stock-movements`,
    );
  }

  getPriceHistory(productId: string): Observable<ProductPriceHistoryEntry[]> {
    return this.http.get<ProductPriceHistoryEntry[]>(
      `${environment.apiBaseUrl}/products/${encodeURIComponent(productId)}/price-history`,
    );
  }

  getClientPrices(productId: string): Observable<ProductClientPrice[]> {
    return this.http.get<ProductClientPrice[]>(
      `${environment.apiBaseUrl}/products/${encodeURIComponent(productId)}/client-prices`,
    );
  }

  getClientPriceLookups(productId: string): Observable<ProductClientPriceLookup[]> {
    return this.http.get<ProductClientPriceLookup[]>(
      `${environment.apiBaseUrl}/products/${encodeURIComponent(productId)}/client-lookups`,
    );
  }

  addClientPrice(
    productId: string,
    request: ProductClientPriceWriteRequest,
  ): Observable<{ id: string }> {
    return this.http.post<{ id: string }>(
      `${environment.apiBaseUrl}/products/${encodeURIComponent(productId)}/client-prices`,
      request,
    );
  }

  deleteClientPrice(productId: string, clientPriceId: string): Observable<void> {
    return this.http.delete<void>(
      `${environment.apiBaseUrl}/products/${encodeURIComponent(productId)}/client-prices/${encodeURIComponent(clientPriceId)}`,
    );
  }
}
