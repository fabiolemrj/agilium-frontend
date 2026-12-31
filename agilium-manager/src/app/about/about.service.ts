import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { AboutInfo } from './about.models';

@Injectable({ providedIn: 'root' })
export class AboutService {
  private readonly http = inject(HttpClient);

  get(): Observable<AboutInfo> {
    return this.http.get<AboutInfo>(`${environment.apiBaseUrl}/about`);
  }
}
