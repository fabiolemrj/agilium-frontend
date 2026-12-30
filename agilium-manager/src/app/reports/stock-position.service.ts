import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  StockPositionFilters,
  StockPositionLookups,
  StockPositionResult,
} from './stock-position.models';

@Injectable({ providedIn: 'root' })
export class StockPositionService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/reports/stock-position`;

  getReport(
    filters: StockPositionFilters,
    page: number,
    pageSize: number,
  ): Observable<StockPositionResult> {
    let params = new HttpParams()
      .set('stockId', filters.stockId)
      .set('page', page)
      .set('pageSize', pageSize);

    if (filters.groupId) {
      params = params.set('groupId', filters.groupId);
    }

    if (filters.onlyBelowMinimum) {
      params = params.set('onlyBelowMinimum', 'true');
    }

    return this.http.get<StockPositionResult>(this.baseUrl, { params });
  }

  getLookups(): Observable<StockPositionLookups> {
    return this.http.get<StockPositionLookups>(`${this.baseUrl}/lookups`);
  }
}
