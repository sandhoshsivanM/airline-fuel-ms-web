import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  FuelTransaction, FuelTransactionCreate, FuelTransactionQuery, FuelTransactionUpdate, PagedResult,
} from './models';
import { toParams } from './api';

@Injectable({ providedIn: 'root' })
export class TransactionsService {
  private http = inject(HttpClient);
  private base = `${environment.apiBaseUrl}/fueltransactions`;

  list(q: FuelTransactionQuery): Observable<PagedResult<FuelTransaction>> {
    return this.http.get<PagedResult<FuelTransaction>>(this.base, { params: toParams(q) });
  }
  get(id: number): Observable<FuelTransaction> { return this.http.get<FuelTransaction>(`${this.base}/${id}`); }
  create(dto: FuelTransactionCreate): Observable<FuelTransaction> {
    return this.http.post<FuelTransaction>(this.base, dto);
  }
  update(id: number, dto: FuelTransactionUpdate): Observable<FuelTransaction> {
    return this.http.put<FuelTransaction>(`${this.base}/${id}`, dto);
  }
  cancel(id: number): Observable<void> { return this.http.delete<void>(`${this.base}/${id}`); }
}
