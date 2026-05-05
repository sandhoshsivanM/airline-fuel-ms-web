import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  Country, FuelPrice, FuelPriceCreate, FuelProvider, FuelProviderAddress,
  FuelProviderAddressCreate, FuelProviderAddressUpdate, FuelProviderCreate,
  FuelProviderQuery, FuelProviderUpdate, PagedResult,
} from './models';
import { toParams } from './api';

@Injectable({ providedIn: 'root' })
export class ProvidersService {
  private http = inject(HttpClient);
  private base = `${environment.apiBaseUrl}/fuelproviders`;

  list(q: FuelProviderQuery): Observable<PagedResult<FuelProvider>> {
    return this.http.get<PagedResult<FuelProvider>>(this.base, { params: toParams(q) });
  }
  get(id: number): Observable<FuelProvider>                   { return this.http.get<FuelProvider>(`${this.base}/${id}`); }
  countries(): Observable<Country[]>                          { return this.http.get<Country[]>(`${this.base}/countries`); }
  create(dto: FuelProviderCreate): Observable<FuelProvider>   { return this.http.post<FuelProvider>(this.base, dto); }
  update(id: number, dto: FuelProviderUpdate): Observable<FuelProvider> {
    return this.http.put<FuelProvider>(`${this.base}/${id}`, dto);
  }
  remove(id: number): Observable<void>                        { return this.http.delete<void>(`${this.base}/${id}`); }

  // Addresses
  addresses(id: number): Observable<FuelProviderAddress[]>    { return this.http.get<FuelProviderAddress[]>(`${this.base}/${id}/addresses`); }
  addAddress(id: number, dto: FuelProviderAddressCreate): Observable<FuelProviderAddress> {
    return this.http.post<FuelProviderAddress>(`${this.base}/${id}/addresses`, dto);
  }
  updateAddress(id: number, addrId: number, dto: FuelProviderAddressUpdate): Observable<FuelProviderAddress> {
    return this.http.put<FuelProviderAddress>(`${this.base}/${id}/addresses/${addrId}`, dto);
  }
  removeAddress(id: number, addrId: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}/addresses/${addrId}`);
  }

  // Prices
  prices(id: number): Observable<FuelPrice[]> { return this.http.get<FuelPrice[]>(`${this.base}/${id}/prices`); }
  addPrice(id: number, dto: FuelPriceCreate): Observable<FuelPrice> {
    return this.http.post<FuelPrice>(`${this.base}/${id}/prices`, dto);
  }
}
