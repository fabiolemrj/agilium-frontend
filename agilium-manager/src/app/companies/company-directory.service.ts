import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { CompanySummary, CompanyUsers } from './company-directory.models';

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
}
