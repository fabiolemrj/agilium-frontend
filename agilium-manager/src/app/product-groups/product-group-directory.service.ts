import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  ProductGroupDetail,
  ProductGroupPage,
  ProductGroupWriteRequest,
  ProductSubGroupItem,
} from './product-group-directory.models';

@Injectable({ providedIn: 'root' })
export class ProductGroupDirectoryService {
  private readonly http = inject(HttpClient);

  getPage(
    search: string,
    page: number,
    pageSize: number,
    status?: number,
  ): Observable<ProductGroupPage> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    const normalizedSearch = search.trim();
    if (normalizedSearch.length > 0) {
      params = params.set('search', normalizedSearch);
    }

    if (status !== undefined) {
      params = params.set('status', status);
    }

    return this.http.get<ProductGroupPage>(this.groupsUrl(), { params });
  }

  getById(groupId: string): Observable<ProductGroupDetail> {
    return this.http.get<ProductGroupDetail>(`${this.groupsUrl()}/${encodeURIComponent(groupId)}`);
  }

  create(request: ProductGroupWriteRequest): Observable<{ id: string }> {
    return this.http.post<{ id: string }>(this.groupsUrl(), request);
  }

  update(groupId: string, request: ProductGroupWriteRequest): Observable<{ id: string }> {
    return this.http.put<{ id: string }>(
      `${this.groupsUrl()}/${encodeURIComponent(groupId)}`,
      request,
    );
  }

  delete(groupId: string): Observable<void> {
    return this.http.delete<void>(`${this.groupsUrl()}/${encodeURIComponent(groupId)}`);
  }

  getSubGroups(groupId: string): Observable<ProductSubGroupItem[]> {
    return this.http.get<ProductSubGroupItem[]>(
      `${this.groupsUrl()}/${encodeURIComponent(groupId)}/subgroups`,
    );
  }

  createSubGroup(groupId: string, request: ProductGroupWriteRequest): Observable<{ id: string }> {
    return this.http.post<{ id: string }>(
      `${this.groupsUrl()}/${encodeURIComponent(groupId)}/subgroups`,
      request,
    );
  }

  updateSubGroup(
    groupId: string,
    subGroupId: string,
    request: ProductGroupWriteRequest,
  ): Observable<{ id: string }> {
    return this.http.put<{ id: string }>(
      `${this.groupsUrl()}/${encodeURIComponent(groupId)}/subgroups/${encodeURIComponent(subGroupId)}`,
      request,
    );
  }

  deleteSubGroup(groupId: string, subGroupId: string): Observable<void> {
    return this.http.delete<void>(
      `${this.groupsUrl()}/${encodeURIComponent(groupId)}/subgroups/${encodeURIComponent(subGroupId)}`,
    );
  }

  private groupsUrl(): string {
    return `${environment.apiBaseUrl}/products/groups`;
  }
}
