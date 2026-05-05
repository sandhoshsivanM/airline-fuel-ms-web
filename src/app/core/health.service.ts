import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface HealthResponse { status: string; time: string; }

@Injectable({ providedIn: 'root' })
export class HealthService {
  private http = inject(HttpClient);

  /** Base URL stripped of /api so we can hit /health (mounted at root in Program.cs). */
  private rootUrl = environment.apiBaseUrl.replace(/\/api\/?$/, '');

  ping(): Observable<HealthResponse> {
    return this.http.get<HealthResponse>(`${this.rootUrl}/health`);
  }

  get apiBaseUrl(): string { return this.rootUrl; }
  get swaggerUrl(): string { return `${this.rootUrl}/swagger`; }
}
