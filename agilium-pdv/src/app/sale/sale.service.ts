import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  CancelSaleResponse,
  CompleteSaleRequest,
  CompleteSaleResponse,
  SaleCustomer,
  SaleDetail,
  SaleLookups,
  SaleProduct,
  SaleVoucher,
} from './sale.models';

@Injectable({ providedIn: 'root' })
export class SaleService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/pdv/venda`;

  getLookups(): Observable<SaleLookups> {
    return this.http.get<SaleLookups>(`${this.baseUrl}/lookups`);
  }

  searchProducts(query: string): Observable<SaleProduct[]> {
    const params = new HttpParams().set('q', query);
    return this.http.get<SaleProduct[]>(`${this.baseUrl}/produtos`, { params });
  }

  searchCustomers(query: string): Observable<SaleCustomer[]> {
    const params = new HttpParams().set('q', query);
    return this.http.get<SaleCustomer[]>(`${this.baseUrl}/clientes`, { params });
  }

  findVoucher(code: string): Observable<SaleVoucher> {
    const params = new HttpParams().set('code', code);
    return this.http.get<SaleVoucher>(`${this.baseUrl}/vale`, { params });
  }

  completeSale(request: CompleteSaleRequest): Observable<CompleteSaleResponse> {
    return this.http.post<CompleteSaleResponse>(this.baseUrl, request);
  }

  getSale(saleId: string): Observable<SaleDetail> {
    return this.http.get<SaleDetail>(`${this.baseUrl}/${encodeURIComponent(saleId)}`);
  }

  getSaleByNumber(number: string): Observable<SaleDetail> {
    return this.http.get<SaleDetail>(
      `${this.baseUrl}/numero/${encodeURIComponent(number)}`,
    );
  }

  cancelSale(saleId: string, reason: string): Observable<CancelSaleResponse> {
    return this.http.post<CancelSaleResponse>(
      `${this.baseUrl}/${encodeURIComponent(saleId)}/cancelar`,
      { reason },
    );
  }
}
