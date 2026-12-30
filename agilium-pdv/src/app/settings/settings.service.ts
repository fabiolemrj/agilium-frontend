import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { PdvSettings } from './settings.models';

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/pdv`;

  getSettings(machine?: string): Observable<PdvSettings> {
    const trimmed = machine?.trim() ?? '';
    if (trimmed.length === 0) {
      return this.http.get<PdvSettings>(`${this.baseUrl}/configuracoes`);
    }

    const params = new HttpParams().set('machine', trimmed);
    return this.http.get<PdvSettings>(`${this.baseUrl}/configuracoes`, { params });
  }
}
