import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  EmployeeDetail,
  EmployeeLookups,
  EmployeePage,
  EmployeeWriteRequest,
} from './employee-directory.models';

@Injectable({ providedIn: 'root' })
export class EmployeeDirectoryService {
  private readonly http = inject(HttpClient);

  getPage(
    search: string,
    page: number,
    pageSize: number,
    status?: number,
  ): Observable<EmployeePage> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    const normalizedSearch = search.trim();
    if (normalizedSearch.length > 0) {
      params = params.set('search', normalizedSearch);
    }

    if (status !== undefined) {
      params = params.set('status', status);
    }

    return this.http.get<EmployeePage>(this.baseUrl(), { params });
  }

  getLookups(employeeId?: string | null): Observable<EmployeeLookups> {
    const url = `${this.baseUrl()}/lookups`;
    if (employeeId === undefined || employeeId === null) {
      return this.http.get<EmployeeLookups>(url);
    }

    return this.http.get<EmployeeLookups>(url, {
      params: new HttpParams().set('employeeId', employeeId),
    });
  }

  getById(employeeId: string): Observable<EmployeeDetail> {
    return this.http.get<EmployeeDetail>(
      `${this.baseUrl()}/${encodeURIComponent(employeeId)}`,
    );
  }

  create(request: EmployeeWriteRequest): Observable<{ id: string }> {
    return this.http.post<{ id: string }>(this.baseUrl(), request);
  }

  update(employeeId: string, request: EmployeeWriteRequest): Observable<{ id: string }> {
    return this.http.put<{ id: string }>(
      `${this.baseUrl()}/${encodeURIComponent(employeeId)}`,
      request,
    );
  }

  delete(employeeId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl()}/${encodeURIComponent(employeeId)}`);
  }

  private baseUrl(): string {
    return `${environment.apiBaseUrl}/employees`;
  }
}
