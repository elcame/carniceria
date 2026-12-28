import { Component, OnInit, inject, signal } from '@angular/core';
import { ApiService } from '../nucleo/api.service';
import { ConfirmacionEliminarPreparacionComponent } from './componentes/componente-confirmacion-eliminar/confirmacion-eliminar-preparacion.component';
import { FormularioPreparacionComponent } from './componentes/componente-formulario/formulario-preparacion.component';
import { ListadoPreparacionesComponent } from './componentes/componente-lista/listado-preparaciones.component';
import { ExistenciaPreparacion, Preparacion, PreparacionDetalle } from './models/preparacion';

@Component({
  selector: 'app-preparacion',
  standalone: true,
  imports: [ListadoPreparacionesComponent, FormularioPreparacionComponent, ConfirmacionEliminarPreparacionComponent],
  template: `
    <section class="page" data-tour="pagina-preparacion">
      <header class="prep__intro">
        <div>
          <h1>Preparación</h1>
          <p>Molida, relajada y otras. Cada producto muestra su porcentaje y la merma queda registrada.</p>
        </div>
        <button type="button" class="btn primario" (click)="nueva()">Nueva preparación</button>
      </header>

      @if (error()) {
        <p class="aviso-error" role="alert">{{ error() }}</p>
      }

      <app-listado-preparaciones
        [preparaciones]="historial()"
        (editar)="editar($event)"
        (eliminar)="aEliminar.set($event)"
      />

      @if (modal()) {
        <app-formulario-preparacion
          [productos]="productos()"
          [edicion]="editando()"
          (cerrado)="cerrar()"
          (guardado)="onGuardado()"
        />
      }

      @if (aEliminar(); as prep) {
        <app-confirmacion-eliminar-preparacion
          [preparacion]="prep"
          (cancelado)="aEliminar.set(null)"
          (eliminado)="onEliminado()"
        />
      }
    </section>
  `,
  styles: [
    `
      .prep__intro {
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        gap: 1rem 1.5rem;
        flex-wrap: wrap;
        margin-bottom: 1.1rem;
      }
      .prep__intro h1 {
        margin: 0;
        font-size: clamp(1.75rem, 2.2vw, 2.1rem);
      }
      .prep__intro p {
        margin: 0.45rem 0 0;
        color: var(--muted);
        max-width: 40rem;
        line-height: 1.45;
      }
      .prep__intro .btn {
        min-height: 2.65rem;
        padding: 0.65rem 1.15rem;
        border-radius: 10px;
        font-weight: 600;
      }
      .aviso-error {
        margin: 0 0 0.9rem;
        padding: 0.7rem 0.85rem;
        border-radius: 10px;
        border: 1px solid rgba(139, 30, 24, 0.28);
        background: rgba(139, 30, 24, 0.08);
        color: #8b1e18;
        font-weight: 600;
      }
    `,
  ],
})
export class PreparacionComponent implements OnInit {
  private readonly api = inject(ApiService);
  productos = signal<ExistenciaPreparacion[]>([]);
  historial = signal<Preparacion[]>([]);
  modal = signal(false);
  editando = signal<PreparacionDetalle | null>(null);
  aEliminar = signal<Preparacion | null>(null);
  error = signal('');

  ngOnInit() {
    this.cargar();
  }

  cargar() {
    this.api.get<ExistenciaPreparacion[]>('/api/existencias').subscribe({
      next: (p) => this.productos.set(p ?? []),
      error: () => this.productos.set([]),
    });
    this.api.get<Preparacion[]>('/api/preparaciones').subscribe({
      next: (h) => this.historial.set(h ?? []),
      error: () => this.historial.set([]),
    });
  }

  nueva() {
    this.error.set('');
    this.editando.set(null);
    this.modal.set(true);
  }

  editar(p: Preparacion) {
    this.error.set('');
    this.api.get<PreparacionDetalle>(`/api/preparaciones/${p.id}`).subscribe({
      next: (d) => {
        this.editando.set(d);
        this.modal.set(true);
      },
      error: (e) => this.error.set(e?.error?.error ?? 'No se pudo abrir la preparación'),
    });
  }

  cerrar() {
    this.modal.set(false);
    this.editando.set(null);
  }

  onGuardado() {
    this.cerrar();
    this.cargar();
  }

  onEliminado() {
    this.aEliminar.set(null);
    this.cargar();
  }
}
