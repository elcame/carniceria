import { Injectable, inject, signal } from '@angular/core';
import { tap } from 'rxjs/operators';
import { ApiService } from './api.service';
import { AuthService } from './auth.service';

export interface SeccionAcceso {
  id: string;
  entrar: boolean;
  modificar: boolean;
}

const ORDEN = [
  'ventas',
  'inventario',
  'preparacion',
  'clientes',
  'resultado',
  'sucursales',
  'nomina',
  'proveedores',
  'auditoria',
];

@Injectable({ providedIn: 'root' })
export class PermisosService {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly mapa = signal<Record<string, SeccionAcceso>>({});
  readonly listo = signal(false);

  cargar() {
    return this.api.get<{ secciones: SeccionAcceso[] }>('/api/acceso').pipe(
      tap((r) => {
        const siguiente: Record<string, SeccionAcceso> = {};
        for (const s of r.secciones ?? []) siguiente[s.id] = s;
        this.mapa.set(siguiente);
        this.listo.set(true);
      }),
    );
  }

  entrar(id: string) {
    if (this.auth.esDueno()) return true;
    return !!this.mapa()[id]?.entrar;
  }

  modificar(id: string) {
    if (this.auth.esDueno()) return true;
    return !!this.mapa()[id]?.modificar;
  }

  primera() {
    return ORDEN.find((id) => this.entrar(id)) ?? 'ventas';
  }
}
