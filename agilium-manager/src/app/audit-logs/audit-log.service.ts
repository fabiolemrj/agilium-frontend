import { HttpClient, HttpParams, HttpResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  AuditErrorDetail,
  AuditErrorPage,
  AuditLogClearResult,
  AuditLogDetail,
  AuditLogFilter,
  AuditLogPage,
  AuditLogTab,
} from './audit-log.models';

@Injectable({ providedIn: 'root' })
export class AuditLogService {
  private readonly http = inject(HttpClient);

  getPage(
    tab: AuditLogTab,
    filter: AuditLogFilter,
    page: number,
    pageSize: number,
  ): Observable<AuditLogPage | AuditErrorPage> {
    const params = this.buildParams(filter).set('page', page).set('pageSize', pageSize);
    return this.http.get<AuditLogPage | AuditErrorPage>(this.listUrl(tab), { params });
  }

  getDetail(tab: AuditLogTab, id: number): Observable<AuditLogDetail | AuditErrorDetail> {
    return this.http.get<AuditLogDetail | AuditErrorDetail>(`${this.listUrl(tab)}/${id}`);
  }

  exportCsv(filter: AuditLogFilter): Observable<HttpResponse<Blob>> {
    return this.http.get(`${this.baseUrl()}/audit-logs/export`, {
      params: this.buildParams(filter),
      observe: 'response',
      responseType: 'blob',
    });
  }

  clear(): Observable<AuditLogClearResult> {
    return this.http.post<AuditLogClearResult>(`${this.baseUrl()}/audit-logs/clear`, null);
  }

  private listUrl(tab: AuditLogTab): string {
    return tab === 'errors'
      ? `${this.baseUrl()}/audit-logs/errors`
      : `${this.baseUrl()}/audit-logs`;
  }

  private buildParams(filter: AuditLogFilter): HttpParams {
    let params = new HttpParams();
    const search = filter.search.trim();
    const user = filter.user.trim();
    if (search.length > 0) {
      params = params.set('search', search);
    }

    if (user.length > 0) {
      params = params.set('user', user);
    }

    if (filter.from) {
      params = params.set('from', filter.from);
    }

    if (filter.to) {
      params = params.set('to', filter.to);
    }

    return params;
  }

  private baseUrl(): string {
    return environment.apiBaseUrl;
  }
}
