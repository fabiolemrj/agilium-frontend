import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { ShiftItem, ShiftPage, ShiftWriteResult } from './shift.models';

@Injectable({ providedIn: 'root' })
export class ShiftService {
  private readonly http = inject(HttpClient);

  getPage(
    search: string,
    dateFrom: string,
    dateTo: string,
    page: number,
    pageSize: number,
  ): Observable<ShiftPage> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    const normalizedSearch = search.trim();
    if (normalizedSearch.length > 0) {
      params = params.set('search', normalizedSearch);
    }

    if (dateFrom) {
      params = params.set('dateFrom', dateFrom);
    }

    if (dateTo) {
      params = params.set('dateTo', dateTo);
    }

    return this.http.get<ShiftPage>(`${environment.apiBaseUrl}/shifts`, { params });
  }

  getOpen(): Observable<ShiftItem> {
    return this.http.get<ShiftItem>(`${environment.apiBaseUrl}/shifts/open`);
  }

  openShift(): Observable<ShiftWriteResult> {
    return this.http.post<ShiftWriteResult>(`${environment.apiBaseUrl}/shifts/open`, null);
  }

  closeShift(shiftId: string, observations: string): Observable<ShiftWriteResult> {
    const trimmed = observations.trim();
    return this.http.post<ShiftWriteResult>(
      `${environment.apiBaseUrl}/shifts/${shiftId}/close`,
      { observations: trimmed.length === 0 ? null : trimmed },
    );
  }
}
