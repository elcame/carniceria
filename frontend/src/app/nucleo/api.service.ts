import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  get<T>(url: string): Observable<T> {
    return this.http.get<T>(url, { withCredentials: true });
  }

  post<T>(url: string, body: unknown): Observable<T> {
    return this.http.post<T>(url, body, this.opciones());
  }

  put<T>(url: string, body: unknown): Observable<T> {
    return this.http.put<T>(url, body, this.opciones());
  }

  patch<T>(url: string, body: unknown): Observable<T> {
    return this.http.patch<T>(url, body, this.opciones());
  }

  delete<T>(url: string): Observable<T> {
    return this.http.delete<T>(url, this.opciones());
  }

  /** Multipart: no fijar Content-Type para que el boundary lo ponga el navegador. */
  postFormulario<T>(url: string, form: FormData): Observable<T> {
    const token = this.auth.sesion()?.csrfToken ?? '';
    return this.http.post<T>(url, form, {
      withCredentials: true,
      headers: new HttpHeaders({ 'X-CSRF-Token': token }),
    });
  }

  private opciones() {
    const token = this.auth.sesion()?.csrfToken ?? '';
    return {
      withCredentials: true,
      headers: new HttpHeaders({ 'X-CSRF-Token': token }),
    };
  }
}
