import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { Invoice, InvoiceCreate, InvoiceQuery, PagedResult } from './models';
import { toParams } from './api';

@Injectable({ providedIn: 'root' })
export class InvoicesService {
  private http = inject(HttpClient);
  private base = `${environment.apiBaseUrl}/invoices`;

  list(q: InvoiceQuery): Observable<PagedResult<Invoice>> {
    return this.http.get<PagedResult<Invoice>>(this.base, { params: toParams(q) });
  }
  get(id: number): Observable<Invoice> { return this.http.get<Invoice>(`${this.base}/${id}`); }
  create(dto: InvoiceCreate): Observable<Invoice> {
    return this.http.post<Invoice>(this.base, dto);
  }
  updateStatus(id: number, status: string): Observable<Invoice> {
    return this.http.put<Invoice>(`${this.base}/${id}/status`, { status });
  }
}
