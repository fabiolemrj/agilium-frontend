import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  UserActiveResult,
  UserCompanyAccess,
  UserCompanyUpdateResult,
  UserDirectoryEntry,
  UserDirectoryFilters,
  UserDirectoryPage,
  UserUpdateRequest,
} from './user-directory.models';

@Injectable({ providedIn: 'root' })
export class UserDirectoryService {
  private readonly http = inject(HttpClient);

  getPage(
    search: string,
    page: number,
    pageSize: number,
    filters: UserDirectoryFilters = {},
  ): Observable<UserDirectoryPage> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    const normalizedSearch = search.trim();
    if (normalizedSearch.length > 0) {
      params = params.set('search', normalizedSearch);
    }

    if (filters.active !== undefined) {
      params = params.set('active', filters.active ? 'true' : 'false');
    }

    if (filters.profileId) {
      params = params.set('profileId', filters.profileId);
    }

    return this.http.get<UserDirectoryPage>(`${environment.apiBaseUrl}/users`, { params });
  }

  getById(userId: string): Observable<UserDirectoryEntry> {
    return this.http.get<UserDirectoryEntry>(
      `${environment.apiBaseUrl}/users/${encodeURIComponent(userId)}`,
    );
  }

  getCompanies(userId: string): Observable<UserCompanyAccess> {
    return this.http.get<UserCompanyAccess>(
      `${environment.apiBaseUrl}/users/${encodeURIComponent(userId)}/companies`,
    );
  }

  update(userId: string, request: UserUpdateRequest): Observable<{ id: string }> {
    return this.http.put<{ id: string }>(
      `${environment.apiBaseUrl}/users/${encodeURIComponent(userId)}`,
      request,
    );
  }

  setActive(userId: string, active: boolean): Observable<UserActiveResult> {
    const action = active ? 'activate' : 'deactivate';
    return this.http.post<UserActiveResult>(
      `${environment.apiBaseUrl}/users/${encodeURIComponent(userId)}/${action}`,
      null,
    );
  }

  replaceCompanies(
    userId: string,
    companyIds: readonly string[],
  ): Observable<UserCompanyUpdateResult> {
    return this.http.put<UserCompanyUpdateResult>(
      `${environment.apiBaseUrl}/users/${encodeURIComponent(userId)}/companies`,
      { companyIds },
    );
  }
}
