import { Component, OnInit, inject, signal } from '@angular/core';
import { ApiService } from '../nucleo/api.service';
import { PermisosService } from '../nucleo/permisos.service';
import { TutorialService } from '../tutorial/tutorial.service';
import { ConfirmacionEliminarProductoComponent } from './componentes/componente-confirmacion-eliminar/confirmacion-eliminar-producto.component';
import { FormularioIngresoComponent } from './componentes/componente-formulario-ingreso/formulario-ingreso.component';
import { FormularioPrecioComponent } from './componentes/componente-formulario-precio/formulario-precio.component';
import { FormularioProductoComponent } from './componentes/componente-formulario-producto/formulario-producto.component';
import { ListadoExistenciasComponent } from './componentes/componente-lista/listado-existencias.component';
import { Existencia } from './models/producto';

@Component({
  selector: 'app-inventario',
  standalone: true,
  imports: [
    ListadoExistenciasComponent,
    FormularioProductoComponent,
    FormularioIngresoComponent,
    FormularioPrecioComponent,
    ConfirmacionEliminarProductoComponent,
  ],
  template: `
    <section class="page" data-tour="pagina-inventario">
      <header class="inv__intro">
        <div>
          <h1>Inventario</h1>
          <p>Existencias de la sucursal activa.</p>
        </div>
        @if (permisos.modificar('inventario')) {
          <button
            type="button"
            class="btn primario"
            data-tour="btn-nuevo-producto"
            (click)="modalProducto.set(true)"
          >
            Nuevo producto
          </button>
        }
      </header>

      <app-listado-existencias
        [existencias]="existencias()"
        [esDueno]="permisos.modificar('inventario')"
        (ingresar)="abrirIngreso($event)"
        (editar)="abrirEdicion($event)"
        (eliminar)="abrirEliminar($event)"
      />

      @if (modalProducto()) {
        <app-formulario-producto (guardado)="onGuardado()" (cerrar)="cerrarProducto()" />
      }
      @if (productoIngreso(); as p) {
        <app-formulario-ingreso
          [producto]="p"
          (guardado)="onGuardado()"
          (cerrar)="cerrarIngreso()"
        />
      }
      @if (productoEdicion(); as p) {
        <app-formulario-precio
          [producto]="p"
          (guardado)="onGuardado()"
          (cerrar)="cerrarEdicion()"
        />
      }
      @if (productoEliminar(); as p) {
        <app-confirmacion-eliminar-producto
          [producto]="p"
          (cancelado)="cerrarEliminar()"
          (eliminado)="onEliminado()"
        />
      }
    </section>
  `,
  styles: [
    `
      .inv__intro {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
        flex-wrap: wrap;
        margin-bottom: 1.25rem;
      }
      .inv__intro h1 {
        margin: 0;
      }
      .inv__intro p {
        margin: 0.4rem 0 0;
        color: var(--muted);
        max-width: 38rem;
      }
    `,
  ],
})
export class InventarioComponent implements OnInit {
  readonly permisos = inject(PermisosService);
  private readonly api = inject(ApiService);
  private readonly tutorial = inject(TutorialService);

  readonly existencias = signal<Existencia[]>([]);
  readonly modalProducto = signal(false);
  readonly productoIngreso = signal<Existencia | null>(null);
  readonly productoEdicion = signal<Existencia | null>(null);
  readonly productoEliminar = signal<Existencia | null>(null);

  ngOnInit() {
    this.cargar();
  }

  cargar() {
    this.api.get<Existencia[]>('/api/existencias').subscribe((e) => this.existencias.set(e));
  }

  abrirIngreso(existencia: Existencia) {
    this.productoIngreso.set(existencia);
  }

  abrirEdicion(existencia: Existencia) {
    this.productoEdicion.set(existencia);
  }

  abrirEliminar(existencia: Existencia) {
    this.productoEliminar.set(existencia);
  }

  onGuardado() {
    const eraProducto = this.modalProducto();
    const eraIngreso = this.productoIngreso() !== null;
    this.modalProducto.set(false);
    this.productoIngreso.set(null);
    this.productoEdicion.set(null);
    this.cargar();
    if (eraProducto) this.tutorial.registrarAccion('producto-guardado');
    if (eraIngreso) this.tutorial.registrarAccion('ingreso-guardado');
  }

  cerrarProducto() {
    this.modalProducto.set(false);
    this.cargar();
  }

  cerrarIngreso() {
    this.productoIngreso.set(null);
    this.cargar();
  }

  cerrarEdicion() {
    this.productoEdicion.set(null);
    this.cargar();
  }

  cerrarEliminar() {
    this.productoEliminar.set(null);
  }

  onEliminado() {
    this.productoEliminar.set(null);
    this.cargar();
  }
}
