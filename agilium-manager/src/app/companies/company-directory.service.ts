import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  CompanyDetail,
  CompanySummary,
  CompanyUsers,
  CompanyWriteRequest,
} from './company-directory.models';

@Injectable({ providedIn: 'root' })
export class CompanyDirectoryService {
  private readonly http = inject(HttpClient);

  list(): Observable<CompanySummary[]> {
    return this.http.get<CompanySummary[]>(`${environment.apiBaseUrl}/companies`);
  }

  getUsers(companyId: string): Observable<CompanyUsers> {
    return this.http.get<CompanyUsers>(
      `${environment.apiBaseUrl}/companies/${encodeURIComponent(companyId)}/users`,
    );
  }

  getById(companyId: string): Observable<CompanyDetail> {
    return this.http.get<CompanyDetail>(
      `${environment.apiBaseUrl}/companies/${encodeURIComponent(companyId)}`,
    );
  }

  create(request: CompanyWriteRequest): Observable<{ id: string; code: string | null }> {
    return this.http.post<{ id: string; code: string | null }>(
      `${environment.apiBaseUrl}/companies`,
      request,
    );
  }

  update(
    companyId: string,
    request: CompanyWriteRequest,
  ): Observable<{ id: string; code: string | null }> {
    return this.http.put<{ id: string; code: string | null }>(
      `${environment.apiBaseUrl}/companies/${encodeURIComponent(companyId)}`,
      request,
    );
  }

  remove(companyId: string): Observable<void> {
    return this.http.delete<void>(
      `${environment.apiBaseUrl}/companies/${encodeURIComponent(companyId)}`,
    );
  }
}
