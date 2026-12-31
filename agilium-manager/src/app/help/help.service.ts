import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { HelpArticle, HelpArticleSummary } from './help.models';

@Injectable({ providedIn: 'root' })
export class HelpService {
  private readonly http = inject(HttpClient);

  list(search?: string): Observable<HelpArticleSummary[]> {
    const trimmed = search?.trim() ?? '';
    const params = trimmed.length > 0 ? new HttpParams().set('search', trimmed) : undefined;
    return this.http.get<HelpArticleSummary[]>(this.baseUrl(), { params });
  }

  get(id: number): Observable<HelpArticle> {
    return this.http.get<HelpArticle>(`${this.baseUrl()}/${id}`);
  }

  private baseUrl(): string {
    return `${environment.apiBaseUrl}/help`;
  }
}
