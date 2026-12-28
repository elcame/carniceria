import { Component, OnInit, inject, signal } from '@angular/core';
import { ApiService } from '../nucleo/api.service';
import { FiltrosAuditoriaComponent } from './componentes/componente-filtros/filtros-auditoria.component';
import { ListadoAuditoriaComponent } from './componentes/componente-lista/listado-auditoria.component';
import {
  EventoAuditoria,
  FiltrosAuditoria,
  RespuestaAuditoria,
  UsuarioFiltro,
} from './models/evento';

const FILTROS_VACIOS: FiltrosAuditoria = {
  desde: '',
  hasta: '',
  usuario: '',
  entidad: '',
};

@Component({
  selector: 'app-auditoria',
  standalone: true,
  imports: [FiltrosAuditoriaComponent, ListadoAuditoriaComponent],
  template: `
    <section class="page" data-tour="pagina-auditoria">
      <header class="aud__intro">
        <div>
          <h1>Auditoría</h1>
          <p>Registro de cada alta, cambio, anulación o eliminación hecho por propietario o cajeros.</p>
        </div>
        <button type="button" class="btn" [disabled]="cargando()" (click)="recargar()">
          Actualizar
        </button>
      </header>

      <app-filtros-auditoria
        [usuarios]="usuarios()"
        [filtros]="filtros()"
        (cambio)="aplicarFiltros($event)"
        (limpiar)="limpiarFiltros()"
      />

      @if (error()) {
        <p class="aviso-error" role="alert">{{ error() }}</p>
      }

      <app-listado-auditoria
        [eventos]="eventos()"
        [total]="total()"
        [cargando]="cargando()"
        [hayMas]="hayMas()"
        (cargarMas)="cargarMas()"
      />
    </section>
  `,
  styles: [
    `
      .aud__intro {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
        flex-wrap: wrap;
        margin-bottom: 1.15rem;
      }
      .aud__intro h1 {
        margin: 0;
      }
      .aud__intro p {
        margin: 0.4rem 0 0;
        color: var(--muted);
        max-width: 42rem;
      }
      .aviso-error {
        margin: 0 0 0.85rem;
        padding: 0.55rem 0.75rem;
        border-radius: 10px;
        border: 1px solid rgba(139, 30, 24, 0.28);
        background: rgba(139, 30, 24, 0.08);
        color: #8b1e18;
        font-size: 0.9rem;
        font-weight: 600;
      }
    `,
  ],
})
export class AuditoriaComponent implements OnInit {
  private readonly api = inject(ApiService);

  readonly usuarios = signal<UsuarioFiltro[]>([]);
  readonly filtros = signal<FiltrosAuditoria>({ ...FILTROS_VACIOS });
  readonly eventos = signal<EventoAuditoria[]>([]);
  readonly total = signal(0);
  readonly hayMas = signal(false);
  readonly cargando = signal(false);
  readonly error = signal('');

  private offset = 0;
  private readonly limit = 50;

  ngOnInit() {
    this.cargarUsuarios();
    this.recargar();
  }

  cargarUsuarios() {
    this.api.get<UsuarioFiltro[]>('/api/auditoria/usuarios').subscribe({
      next: (lista) => this.usuarios.set(lista ?? []),
      error: () => this.usuarios.set([]),
    });
  }

  aplicarFiltros(nuevos: FiltrosAuditoria) {
    this.filtros.set(nuevos);
    this.recargar();
  }

  limpiarFiltros() {
    this.filtros.set({ ...FILTROS_VACIOS });
    this.recargar();
  }

  recargar() {
    this.offset = 0;
    this.pedir(false);
  }

  cargarMas() {
    if (this.cargando() || !this.hayMas()) return;
    this.offset += this.limit;
    this.pedir(true);
  }

  private pedir(acumular: boolean) {
    this.cargando.set(true);
    this.error.set('');
    const params = new URLSearchParams();
    params.set('limit', String(this.limit));
    params.set('offset', String(this.offset));

    const f = this.filtros();
    if (f.desde) params.set('desde', f.desde);
    if (f.hasta) params.set('hasta', f.hasta);
    if (f.usuario) params.set('usuario', f.usuario);
    if (f.entidad) params.set('entidad', f.entidad);

    this.api.get<RespuestaAuditoria>(`/api/auditoria?${params.toString()}`).subscribe({
      next: (resp) => {
        const nuevos = resp.eventos ?? [];
        this.eventos.update((prev) => (acumular ? [...prev, ...nuevos] : nuevos));
        this.total.set(resp.total ?? 0);
        this.hayMas.set(Boolean(resp.hayMas));
        this.cargando.set(false);
      },
      error: (e) => {
        this.cargando.set(false);
        this.error.set(e?.error?.error ?? 'No se pudo cargar la auditoría.');
      },
    });
  }
}
