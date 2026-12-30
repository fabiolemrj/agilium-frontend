import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  SalesReportFilters,
  SalesReportLookups,
  SalesReportResult,
} from './sales-report.models';

@Injectable({ providedIn: 'root' })
export class SalesReportService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/reports/sales`;

  getReport(
    detailed: boolean,
    filters: SalesReportFilters,
    page: number,
    pageSize: number,
  ): Observable<SalesReportResult> {
    let params = new HttpParams()
      .set('dateFrom', filters.dateFrom)
      .set('dateTo', filters.dateTo)
      .set('page', page)
      .set('pageSize', pageSize);

    const employeeId = filters.employeeId?.trim();
    if (employeeId) {
      params = params.set('employeeId', employeeId);
    }

    if (filters.turnNumber !== undefined && filters.turnNumber > 0) {
      params = params.set('turnNumber', filters.turnNumber);
    }

    if (filters.statuses && filters.statuses.length > 0) {
      params = params.set('status', [...filters.statuses].sort((a, b) => a - b).join(','));
    }

    const endpoint = detailed ? 'detailed' : 'simplified';
    return this.http.get<SalesReportResult>(`${this.baseUrl}/${endpoint}`, { params });
  }

  getLookups(): Observable<SalesReportLookups> {
    return this.http.get<SalesReportLookups>(`${this.baseUrl}/lookups`);
  }
}
