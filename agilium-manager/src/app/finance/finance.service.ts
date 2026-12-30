import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  FinanceConsolidationResult,
  FinanceEntryDetails,
  FinanceInstallmentsResult,
  FinanceKind,
  FinanceLookups,
  FinancePage,
  FinanceQuery,
  FinanceWriteRequest,
} from './finance.models';

@Injectable({ providedIn: 'root' })
export class FinanceService {
  private readonly http = inject(HttpClient);

  getPage(kind: FinanceKind, query: FinanceQuery): Observable<FinancePage> {
    const resource = this.resource(kind);
    let params = new HttpParams()
      .set('page', query.page)
      .set('pageSize', query.pageSize);

    const normalizedSearch = query.search.trim();
    if (normalizedSearch.length > 0) {
      params = params.set('search', normalizedSearch);
    }

    if (query.status !== 'all') {
      params = params.set('status', query.status);
    }

    const fromField = query.periodField === 'payment' ? 'paymentFrom' : 'dueFrom';
    const toField = query.periodField === 'payment' ? 'paymentTo' : 'dueTo';
    if (query.periodFrom) {
      params = params.set(fromField, query.periodFrom);
    }

    if (query.periodTo) {
      params = params.set(toField, query.periodTo);
    }

    return this.http.get<FinancePage>(`${environment.apiBaseUrl}/${resource}`, { params });
  }

  getDetails(kind: FinanceKind, id: string): Observable<FinanceEntryDetails> {
    return this.http.get<FinanceEntryDetails>(
      `${environment.apiBaseUrl}/${this.resource(kind)}/${encodeURIComponent(id)}`,
    );
  }

  getLookups(kind: FinanceKind): Observable<FinanceLookups> {
    return this.http.get<FinanceLookups>(
      `${environment.apiBaseUrl}/${this.resource(kind)}/lookups`,
    );
  }

  create(kind: FinanceKind, request: FinanceWriteRequest): Observable<{ id: string }> {
    return this.http.post<{ id: string }>(
      `${environment.apiBaseUrl}/${this.resource(kind)}`,
      request,
    );
  }

  update(
    kind: FinanceKind,
    id: string,
    request: FinanceWriteRequest,
  ): Observable<{ id: string }> {
    return this.http.put<{ id: string }>(
      `${environment.apiBaseUrl}/${this.resource(kind)}/${encodeURIComponent(id)}`,
      request,
    );
  }

  remove(kind: FinanceKind, id: string): Observable<void> {
    return this.http.delete<void>(
      `${environment.apiBaseUrl}/${this.resource(kind)}/${encodeURIComponent(id)}`,
    );
  }

  consolidate(kind: FinanceKind, id: string): Observable<FinanceConsolidationResult> {
    return this.http.post<FinanceConsolidationResult>(
      `${environment.apiBaseUrl}/${this.resource(kind)}/${encodeURIComponent(id)}/consolidate`,
      null,
    );
  }

  reopen(kind: FinanceKind, id: string): Observable<FinanceConsolidationResult> {
    return this.http.post<FinanceConsolidationResult>(
      `${environment.apiBaseUrl}/${this.resource(kind)}/${encodeURIComponent(id)}/reopen`,
      null,
    );
  }

  createInstallments(
    kind: FinanceKind,
    id: string,
    installments: number,
  ): Observable<FinanceInstallmentsResult> {
    return this.http.post<FinanceInstallmentsResult>(
      `${environment.apiBaseUrl}/${this.resource(kind)}/${encodeURIComponent(id)}/installments`,
      { installments },
    );
  }

  private resource(kind: FinanceKind): string {
    return kind === 'payable' ? 'payables' : 'receivables';
  }
}
