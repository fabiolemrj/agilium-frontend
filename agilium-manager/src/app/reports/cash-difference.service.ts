import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  CashDifferenceFilters,
  CashDifferenceLookups,
  CashDifferenceResult,
} from './cash-difference.models';

@Injectable({ providedIn: 'root' })
export class CashDifferenceService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/reports/cash-difference`;

  getReport(
    filters: CashDifferenceFilters,
    page: number,
    pageSize: number,
  ): Observable<CashDifferenceResult> {
    let params = new HttpParams()
      .set('dateFrom', filters.dateFrom)
      .set('dateTo', filters.dateTo)
      .set('page', page)
      .set('pageSize', pageSize);

    const employeeId = filters.employeeId?.trim();
    if (employeeId) {
      params = params.set('employeeId', employeeId);
    }

    return this.http.get<CashDifferenceResult>(this.baseUrl, { params });
  }

  getLookups(): Observable<CashDifferenceLookups> {
    return this.http.get<CashDifferenceLookups>(`${this.baseUrl}/lookups`);
  }
}
