import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  ProfileCreatedResult,
  ProfilePermissions,
  ProfilePermissionsResult,
  ProfileRenamedResult,
  ProfileSummary,
} from './profile-directory.models';

@Injectable({ providedIn: 'root' })
export class ProfileDirectoryService {
  private readonly http = inject(HttpClient);

  list(): Observable<ProfileSummary[]> {
    return this.http.get<ProfileSummary[]>(`${environment.apiBaseUrl}/profiles`);
  }

  getPermissions(profileId: string): Observable<ProfilePermissions> {
    return this.http.get<ProfilePermissions>(
      `${environment.apiBaseUrl}/profiles/${encodeURIComponent(profileId)}/permissions`,
    );
  }

  create(description: string): Observable<ProfileCreatedResult> {
    return this.http.post<ProfileCreatedResult>(`${environment.apiBaseUrl}/profiles`, {
      description,
    });
  }

  rename(profileId: string, description: string): Observable<ProfileRenamedResult> {
    return this.http.put<ProfileRenamedResult>(
      `${environment.apiBaseUrl}/profiles/${encodeURIComponent(profileId)}`,
      { description },
    );
  }

  remove(profileId: string): Observable<void> {
    return this.http.delete<void>(
      `${environment.apiBaseUrl}/profiles/${encodeURIComponent(profileId)}`,
    );
  }

  replacePermissions(profileId: string, areaIds: readonly string[]): Observable<ProfilePermissionsResult> {
    return this.http.put<ProfilePermissionsResult>(
      `${environment.apiBaseUrl}/profiles/${encodeURIComponent(profileId)}/permissions`,
      { areaIds },
    );
  }
}
