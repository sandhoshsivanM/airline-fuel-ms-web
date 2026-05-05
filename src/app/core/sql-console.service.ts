import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface SqlQueryResult {
  success: boolean;
  provider: string;
  elapsedMs: number;
  rowCount: number;
  columns: string[];
  rows: any[][];
  error: string | null;
}

export interface ColumnInfo { name: string; type: string; nullable: boolean; }
export interface TableInfo  { tableName: string; columns: ColumnInfo[]; }

@Injectable({ providedIn: 'root' })
export class SqlConsoleService {
  private http = inject(HttpClient);
  private base = `${environment.apiBaseUrl}/admin/sql`;

  run(query: string): Observable<SqlQueryResult> {
    return this.http.post<SqlQueryResult>(`${this.base}/run`, { query });
  }
  schema(): Observable<TableInfo[]> {
    return this.http.get<TableInfo[]>(`${this.base}/schema`);
  }
}
