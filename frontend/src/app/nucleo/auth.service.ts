import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { tap } from 'rxjs/operators';
import { Sesion } from './sesion';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly _sesion = signal<Sesion | null>(this.leerLocal());

  readonly sesion = this._sesion.asReadonly();
  readonly esDueno = computed(() => this._sesion()?.rol === 'dueno');
  readonly autenticado = computed(() => !!this._sesion());

  login(email: string, password: string) {
    return this.http
      .post<Sesion>('/api/auth/login', { email, password }, { withCredentials: true })
      .pipe(tap((s) => this.guardar(s)));
  }

  registro(body: Record<string, string>) {
    return this.http
      .post<Sesion>('/api/auth/registro', body, { withCredentials: true })
      .pipe(tap((s) => this.guardar(s)));
  }

  refrescar() {
    return this.http.get<Sesion>('/api/auth/yo', { withCredentials: true }).pipe(
      tap({
        next: (s) => this.guardar(s),
        error: () => this.limpiar(),
      })
    );
  }

  logout() {
    const token = this._sesion()?.csrfToken ?? '';
    return this.http
      .post('/api/auth/logout', {}, { withCredentials: true, headers: { 'X-CSRF-Token': token } })
      .pipe(
        tap({
          next: () => this.salir(),
          error: () => this.salir(),
        })
      );
  }

  actualizarSucursal(sucursalId: string) {
    const actual = this._sesion();
    if (!actual) return;
    this.guardar({ ...actual, sucursalActiva: sucursalId });
  }

  guardarSesion(s: Sesion) {
    this.guardar(s);
  }

  private guardar(s: Sesion) {
    this._sesion.set(s);
    localStorage.setItem('carniceria_sesion', JSON.stringify(s));
  }

  private limpiar() {
    this._sesion.set(null);
    localStorage.removeItem('carniceria_sesion');
  }

  private salir() {
    this.limpiar();
    void this.router.navigateByUrl('/');
  }

  private leerLocal(): Sesion | null {
    try {
      const raw = localStorage.getItem('carniceria_sesion');
      return raw ? (JSON.parse(raw) as Sesion) : null;
    } catch {
      return null;
    }
  }
}
