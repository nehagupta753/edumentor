import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';

export const API = '/api';

@Injectable({ providedIn: 'root' })
export class Api {
  constructor(private http: HttpClient) {}
  get<T = any>(path: string) { return this.http.get<T>(API + path); }
  post<T = any>(path: string, body: any = {}) { return this.http.post<T>(API + path, body); }
  put<T = any>(path: string, body: any = {}) { return this.http.put<T>(API + path, body); }
  patch<T = any>(path: string, body: any = {}) { return this.http.patch<T>(API + path, body); }
  delete<T = any>(path: string) { return this.http.delete<T>(API + path); }
  blob(path: string) { return this.http.get(API + path, { responseType: 'blob' }); }
  upload<T = any>(path: string, form: FormData) { return this.http.post<T>(API + path, form); }
  msg(e: any): string {
    if (typeof e?.error?.error === 'string') return e.error.error;
    if (e?.status === 401) return 'Your session expired. Sign in again and retry.';
    if (e?.status === 0) return 'Could not reach the server. Check your connection and retry.';
    return 'Something went wrong';
  }
}
