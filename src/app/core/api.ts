import { HttpParams } from '@angular/common/http';

/** Build HttpParams from a plain object, skipping null/undefined/empty values. */
export function toParams(obj: Record<string, any>): HttpParams {
  let params = new HttpParams();
  for (const [k, v] of Object.entries(obj)) {
    if (v === null || v === undefined || v === '') continue;
    params = params.set(k, String(v));
  }
  return params;
}
