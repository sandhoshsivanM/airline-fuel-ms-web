import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { LoginRequest, LoginResponse } from './models';

const STORAGE_KEY = 'airfuel_auth';

interface StoredAuth { token: string; role: string; username: string; }

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);

  private _auth = signal<StoredAuth | null>(this.loadFromStorage());

  readonly auth = this._auth.asReadonly();
  readonly isLoggedIn = computed(() => !!this._auth()?.token);
  readonly username = computed(() => this._auth()?.username ?? '');
  readonly role = computed(() => this._auth()?.role ?? '');
  readonly isAdmin = computed(() => this._auth()?.role === 'Admin');

  login(req: LoginRequest): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${environment.apiBaseUrl}/auth/login`, req)
      .pipe(tap(res => this.persist(res)));
  }

  logout() {
    localStorage.removeItem(STORAGE_KEY);
    this._auth.set(null);
  }

  get token(): string | null { return this._auth()?.token ?? null; }

  private persist(res: LoginResponse) {
    const stored: StoredAuth = { token: res.token, role: res.role, username: res.username };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
    this._auth.set(stored);
  }

  private loadFromStorage(): StoredAuth | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) as StoredAuth : null;
    } catch { return null; }
  }
}
