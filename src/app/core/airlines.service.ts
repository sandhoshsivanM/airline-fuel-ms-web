import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  Airline, AirlineCreate, AirlineUpdate, AirlineQuery, AirlineSummary, PagedResult,
} from './models';
import { toParams } from './api';

@Injectable({ providedIn: 'root' })
export class AirlinesService {
  private http = inject(HttpClient);
  private base = `${environment.apiBaseUrl}/airlines`;

  list(q: AirlineQuery): Observable<PagedResult<Airline>> {
    return this.http.get<PagedResult<Airline>>(this.base, { params: toParams(q) });
  }
  get(id: number): Observable<Airline>           { return this.http.get<Airline>(`${this.base}/${id}`); }
  summary(): Observable<AirlineSummary[]>        { return this.http.get<AirlineSummary[]>(`${this.base}/summary`); }
  create(dto: AirlineCreate): Observable<Airline>{ return this.http.post<Airline>(this.base, dto); }
  update(id: number, dto: AirlineUpdate): Observable<Airline> {
    return this.http.put<Airline>(`${this.base}/${id}`, dto);
  }
  remove(id: number): Observable<void>           { return this.http.delete<void>(`${this.base}/${id}`); }
}
