import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ApiService } from '../nucleo/api.service';
import { ConfirmacionEliminarSucursalComponent } from './confirmacion-eliminar/confirmacion-eliminar-sucursal.component';
import { FormularioSucursalComponent } from './formulario/formulario-sucursal.component';
import { ListadoSucursalesComponent } from './listado/listado-sucursales.component';
import { Sucursal } from './models/sucursal';
import {
  PersonaResumen,
  PersonalPorSucursalComponent,
} from './personal-por-sucursal/personal-por-sucursal.component';
import { ResumenSucursalesComponent } from './resumen/resumen-sucursales.component';

@Component({
  selector: 'app-sucursales',
  standalone: true,
  imports: [
    ConfirmacionEliminarSucursalComponent,
    FormularioSucursalComponent,
    ListadoSucursalesComponent,
    ResumenSucursalesComponent,
    PersonalPorSucursalComponent,
  ],
  template: `
    <section class="page sucursales" data-tour="pagina-sucursales">
      <header class="sucursales__intro">
        <div>
          <h1>Sucursales</h1>
          <p>Cree los locales de la carnicería. El inventario, las ventas y la nómina quedan ligados a cada sucursal.</p>
        </div>
        <button type="button" class="btn primario" data-tour="btn-nueva-sucursal" (click)="abrirNuevo()">
          Nueva sucursal
        </button>
      </header>

      <app-resumen-sucursales
        [total]="sucursales().length"
        [activas]="activas()"
        [personal]="personalUnico()"
      />

      <div class="sucursales__stack">
        <app-listado-sucursales
          [sucursales]="sucursales()"
          [personalPorSucursal]="conteoPorSucursal()"
          (editar)="abrirEdicion($event)"
          (eliminar)="pedirEliminar($event)"
        />
        <app-personal-por-sucursal [sucursales]="sucursales()" [personas]="personas()" />
      </div>

      @if (mostrarNuevo()) {
        <div class="modal-fondo" (click)="cerrarNuevo()" role="presentation">
          <div
            class="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-nueva-suc"
            (click)="$event.stopPropagation()"
          >
            <header class="modal__cabecera">
              <h2 id="titulo-nueva-suc">Nueva sucursal</h2>
              <button type="button" class="cerrar" (click)="cerrarNuevo()" aria-label="Cerrar">×</button>
            </header>
            <app-formulario-sucursal [plano]="true" (creada)="onCreada($event)" />
          </div>
        </div>
      }

      @if (editando(); as actual) {
        <div class="modal-fondo" (click)="cerrarEdicion()" role="presentation">
          <div
            class="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-editar-suc"
            (click)="$event.stopPropagation()"
          >
            <header class="modal__cabecera">
              <h2 id="titulo-editar-suc">Editar sucursal</h2>
              <button type="button" class="cerrar" (click)="cerrarEdicion()" aria-label="Cerrar">×</button>
            </header>
            <app-formulario-sucursal [plano]="true" [sucursal]="actual" (guardada)="onGuardada()" />
          </div>
        </div>
      }

      @if (porEliminar(); as actual) {
        <app-confirmacion-eliminar-sucursal
          [sucursal]="actual"
          (cerrar)="porEliminar.set(null)"
          (eliminada)="onEliminada()"
        />
      }
    </section>
  `,
  styles: [
    `
      .sucursales {
        max-width: 1280px;
      }
      .sucursales__intro {
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        gap: 1rem 1.5rem;
        flex-wrap: wrap;
        margin-bottom: 1.1rem;
      }
      .sucursales__intro h1 {
        margin: 0;
        font-size: clamp(1.75rem, 2.2vw, 2.1rem);
        line-height: 1.15;
      }
      .sucursales__intro p {
        margin: 0.45rem 0 0;
        color: var(--muted);
        max-width: 36rem;
        font-size: 1rem;
        line-height: 1.45;
      }
      .sucursales__intro .btn {
        flex-shrink: 0;
        min-height: 2.65rem;
        padding: 0.65rem 1.15rem;
        border-radius: 10px;
        font-weight: 600;
      }
      .sucursales__stack {
        display: grid;
        grid-template-columns: minmax(0, 1.45fr) minmax(280px, 0.95fr);
        gap: 1.15rem;
        align-items: stretch;
      }
      @media (max-width: 960px) {
        .sucursales__stack {
          grid-template-columns: 1fr;
        }
      }
      .modal-fondo {
        position: fixed;
        inset: 0;
        background: rgba(26, 12, 9, 0.48);
        display: grid;
        place-items: center;
        padding: 1rem;
        z-index: 40;
      }
      .modal {
        width: min(440px, 100%);
        max-height: min(92vh, 640px);
        overflow: auto;
        background: var(--paper);
        border-radius: 16px;
        padding: 1.15rem 1.25rem 1.3rem;
        display: grid;
        gap: 1rem;
        border: 1px solid var(--line);
        box-shadow: 0 28px 56px rgba(26, 12, 9, 0.28);
      }
      .modal__cabecera {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
      }
      .modal__cabecera h2 {
        margin: 0;
        font-size: 1.35rem;
      }
      .cerrar {
        border: 0;
        background: transparent;
        font-size: 1.55rem;
        line-height: 1;
        cursor: pointer;
        color: var(--muted);
        padding: 0.15rem 0.35rem;
      }
    `,
  ],
})
export class SucursalesComponent implements OnInit {
  private readonly api = inject(ApiService);
  sucursales = signal<Sucursal[]>([]);
  personas = signal<PersonaResumen[]>([]);
  mostrarNuevo = signal(false);
  editando = signal<Sucursal | null>(null);
  porEliminar = signal<Sucursal | null>(null);

  readonly activas = computed(() => this.sucursales().filter((s) => s.activa).length);
  readonly personalUnico = computed(() => this.personas().length);
  readonly conteoPorSucursal = computed(() => {
    const mapa: Record<string, number> = {};
    for (const p of this.personas()) {
      if (p.sucursalId) mapa[p.sucursalId] = (mapa[p.sucursalId] ?? 0) + 1;
    }
    return mapa;
  });

  ngOnInit() {
    this.cargar();
  }

  cargar() {
    this.api.get<Sucursal[]>('/api/sucursales').subscribe({
      next: (lista) => this.sucursales.set(lista ?? []),
      error: () => this.sucursales.set([]),
    });
    this.api.get<PersonaResumen[]>('/api/personal').subscribe({
      next: (lista) => this.personas.set(lista ?? []),
      error: () => this.personas.set([]),
    });
  }

  abrirNuevo() {
    this.mostrarNuevo.set(true);
  }

  cerrarNuevo() {
    this.mostrarNuevo.set(false);
  }

  onCreada(_: Sucursal) {
    this.cerrarNuevo();
    this.cargar();
  }

  abrirEdicion(sucursal: Sucursal) {
    this.editando.set(sucursal);
  }

  cerrarEdicion() {
    this.editando.set(null);
  }

  onGuardada() {
    this.cerrarEdicion();
    this.cargar();
  }

  pedirEliminar(sucursal: Sucursal) {
    this.porEliminar.set(sucursal);
  }

  onEliminada() {
    this.porEliminar.set(null);
    this.cargar();
  }
}
