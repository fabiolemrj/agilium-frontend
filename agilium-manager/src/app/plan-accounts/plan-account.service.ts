import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  PlanAccountItem,
  PlanAccountMovementsPage,
  PlanAccountPage,
  PlanAccountWriteRequest,
} from './plan-account.models';

@Injectable({ providedIn: 'root' })
export class PlanAccountService {
  private readonly http = inject(HttpClient);

  getPage(
    search: string,
    page: number,
    pageSize: number,
    status?: number,
    type?: number,
    parentId?: string,
  ): Observable<PlanAccountPage> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    const normalizedSearch = search.trim();
    if (normalizedSearch.length > 0) {
      params = params.set('search', normalizedSearch);
    }

    if (status !== undefined) {
      params = params.set('status', status);
    }

    if (type !== undefined) {
      params = params.set('type', type);
    }

    if (parentId) {
      params = params.set('parentId', parentId);
    }

    return this.http.get<PlanAccountPage>(this.baseUrl(), { params });
  }

  getTree(status?: number, selectableOnly?: boolean): Observable<PlanAccountItem[]> {
    let params = new HttpParams();
    if (status !== undefined) {
      params = params.set('status', status);
    }

    if (selectableOnly) {
      params = params.set('selectableOnly', 'true');
    }

    return this.http.get<PlanAccountItem[]>(`${this.baseUrl()}/tree`, { params });
  }

  getById(accountId: string): Observable<PlanAccountItem> {
    return this.http.get<PlanAccountItem>(
      `${this.baseUrl()}/${encodeURIComponent(accountId)}`,
    );
  }

  getMovements(
    accountId: string,
    from: string,
    to: string,
    page: number,
    pageSize: number,
  ): Observable<PlanAccountMovementsPage> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    if (from) {
      params = params.set('from', from);
    }

    if (to) {
      params = params.set('to', to);
    }

    return this.http.get<PlanAccountMovementsPage>(
      `${this.baseUrl()}/${encodeURIComponent(accountId)}/movements`,
      { params },
    );
  }

  create(request: PlanAccountWriteRequest): Observable<{ id: string; code: string }> {
    return this.http.post<{ id: string; code: string }>(this.baseUrl(), request);
  }

  update(
    accountId: string,
    request: PlanAccountWriteRequest,
  ): Observable<{ id: string; code: string }> {
    return this.http.put<{ id: string; code: string }>(
      `${this.baseUrl()}/${encodeURIComponent(accountId)}`,
      request,
    );
  }

  delete(accountId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl()}/${encodeURIComponent(accountId)}`);
  }

  refreshBalance(accountId: string): Observable<{ updatedAccounts: number }> {
    return this.http.post<{ updatedAccounts: number }>(
      `${this.baseUrl()}/${encodeURIComponent(accountId)}/refresh-balance`,
      null,
    );
  }

  private baseUrl(): string {
    return `${environment.apiBaseUrl}/plan-accounts`;
  }
}
