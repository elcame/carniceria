import { Component, OnDestroy, OnInit, ViewChild, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { AltaProductoRapidoComponent } from '../inventario/componentes/componente-alta-producto/alta-producto-rapido.component';
import { ResumenEntradas } from '../inventario/models/entrada';
import { Producto } from '../inventario/models/producto';
import { ApiService } from '../nucleo/api.service';
import { TutorialService } from '../tutorial/tutorial.service';
import { CartasResumenComponent } from './componentes/componente-cartas-resumen/cartas-resumen.component';
import { FormularioProveedorComponent } from './componentes/componente-formulario/formulario-proveedor.component';
import { ListadoProveedoresComponent } from './componentes/componente-lista/listado-proveedores.component';
import { FormularioCompraComponent } from './compra/formulario-compra.component';
import { FormularioPagoProveedorComponent } from './pago/formulario-pago-proveedor.component';
import {
  PeriodoSeleccionado,
  SelectorPeriodoComponent,
} from './componentes/componente-selector-periodo/selector-periodo.component';
import { Proveedor } from './models/proveedor';

@Component({
  selector: 'app-proveedores',
  standalone: true,
  imports: [
    FormsModule,
    SelectorPeriodoComponent,
    CartasResumenComponent,
    ListadoProveedoresComponent,
    FormularioProveedorComponent,
    FormularioCompraComponent,
    FormularioPagoProveedorComponent,
    AltaProductoRapidoComponent,
  ],
  template: `
    <section class="page proveedores" data-tour="pagina-proveedores">
      <header class="proveedores__intro">
        <div>
          <h1>Proveedores</h1>
          <p>Quién le vende la carne al local. Desde aquí puede comprar, pagar y ver el saldo.</p>
        </div>
        <button
          type="button"
          class="btn primario"
          data-tour="btn-nuevo-proveedor"
          (click)="abrirNuevo()"
        >
          Nuevo proveedor
        </button>
      </header>

      <app-selector-periodo [año]="anio()" [mes]="mes()" (cambio)="aplicarPeriodo($event)" />
      @if (errorResumen()) {
        <p class="aviso-error aviso-resumen" role="alert">{{ errorResumen() }}</p>
      }
      <app-cartas-resumen [resumen]="resumen()" />
      <app-listado-proveedores
        [proveedores]="proveedores()"
        [anio]="anio()"
        [mes]="mes()"
        (editar)="editar($event)"
        (desactivar)="desactivar($event)"
        (comprar)="abrirCompra($event)"
        (pagar)="abrirPago($event)"
      />

      @if (mostrarNuevo()) {
        <div class="modal-fondo" (click)="cerrarNuevo()" role="presentation">
          <div
            class="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-nuevo-prov"
            (click)="$event.stopPropagation()"
          >
            <header class="modal__cabecera">
              <h2 id="titulo-nuevo-prov">Nuevo proveedor</h2>
              <button type="button" class="cerrar" (click)="cerrarNuevo()" aria-label="Cerrar">×</button>
            </header>
            <app-formulario-proveedor [plano]="true" (creado)="onCreado($event)" />
          </div>
        </div>
      }

      @if (comprando(); as p) {
        <div
          class="modal-fondo"
          [class.modal-fondo--con-alta]="altaCompra()"
          (click)="onFondoCompra()"
          role="presentation"
        >
          <div class="compra-grupo">
            <div class="modal modal--compra" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
              <header class="modal__cabecera">
                <h2>Comprar</h2>
                <button type="button" class="cerrar" (click)="cerrarCompra()" aria-label="Cerrar">×</button>
              </header>
              <app-formulario-compra
                [proveedor]="p"
                (cerrado)="cerrarCompra()"
                (guardada)="onCompraGuardada()"
                (pedirAlta)="altaCompra.set(true)"
              />
            </div>
            @if (altaCompra()) {
              <div
                class="modal modal--alta-prod"
                role="dialog"
                aria-modal="true"
                aria-labelledby="titulo-nuevo-prod-compra"
                (click)="$event.stopPropagation()"
              >
                <header class="modal__cabecera">
                  <h2 id="titulo-nuevo-prod-compra">Nuevo producto</h2>
                  <button type="button" class="cerrar" (click)="altaCompra.set(false)" aria-label="Cerrar">×</button>
                </header>
                <app-alta-producto-rapido
                  (creado)="onProductoCompraCreado($event)"
                  (cancelado)="altaCompra.set(false)"
                />
              </div>
            }
          </div>
        </div>
      }

      @if (pagando(); as p) {
        <div class="modal-fondo" (click)="cerrarPago()" role="presentation">
          <div class="modal" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
            <header class="modal__cabecera">
              <h2>Pagar al proveedor</h2>
              <button type="button" class="cerrar" (click)="cerrarPago()" aria-label="Cerrar">×</button>
            </header>
            <app-formulario-pago-proveedor [proveedor]="p" (cerrado)="cerrarPago()" (pagado)="onPagoRegistrado()" />
          </div>
        </div>
      }

      @if (editando()) {
        <div class="modal-fondo" (click)="cerrarEdicion()" role="presentation">
          <form class="modal" (ngSubmit)="guardarEdicion()" (click)="$event.stopPropagation()">
            <header class="modal__cabecera">
              <h2>Editar proveedor</h2>
              <button type="button" class="cerrar" (click)="cerrarEdicion()" aria-label="Cerrar">×</button>
            </header>
            <div class="edicion__campos">
              <label>Nombre <input [(ngModel)]="edicion.nombre" name="enombre" required /></label>
              <label>NIT <input [(ngModel)]="edicion.nit" name="enit" /></label>
              <label>Teléfono <input [(ngModel)]="edicion.telefono" name="etel" /></label>
              <label>Contacto <input [(ngModel)]="edicion.contacto" name="econt" /></label>
              <label class="ancho">Notas <textarea [(ngModel)]="edicion.notas" name="enotas" rows="2"></textarea></label>
              <label class="check">
                <input type="checkbox" [(ngModel)]="edicion.activo" name="eactivo" />
                Activo
              </label>
            </div>
            @if (errorEdicion()) {
              <p class="aviso-error" role="alert">{{ errorEdicion() }}</p>
            }
            <div class="acciones">
              <button class="btn primario" type="submit">Guardar cambios</button>
              <button class="btn" type="button" (click)="cerrarEdicion()">Cancelar</button>
            </div>
          </form>
        </div>
      }
    </section>
  `,
  styles: [
    `
      .proveedores__intro {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
        flex-wrap: wrap;
        margin-bottom: 1.25rem;
      }
      .proveedores__intro h1 {
        margin: 0;
      }
      .proveedores__intro p {
        margin: 0.4rem 0 0;
        color: var(--muted);
        max-width: 38rem;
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
      .compra-grupo {
        position: relative;
        width: min(980px, calc(100vw - 2rem));
      }
      .modal-fondo--con-alta .compra-grupo {
        --compra: min(980px, calc(100vw - 2rem));
        --alta: min(420px, calc(100vw - 2rem));
        --falta: max(
          0px,
          calc(var(--compra) / 2 + 0.85rem + var(--alta) + 1rem - 50vw)
        );
        transform: translateX(calc(-1 * var(--falta)));
      }
      .modal--ancho {
        width: min(640px, 100%);
      }
      .modal {
        width: min(480px, 100%);
        max-height: min(92vh, 720px);
        overflow: auto;
        background: var(--paper);
        border-radius: 16px;
        padding: 1.15rem 1.25rem 1.3rem;
        display: grid;
        gap: 1rem;
        border: 1px solid var(--line);
        box-shadow: 0 28px 56px rgba(26, 12, 9, 0.28);
      }
      .modal.modal--compra {
        width: 100%;
        max-height: 96vh;
        overflow: auto;
      }
      .modal.modal--alta-prod {
        position: absolute;
        left: calc(100% + 0.85rem);
        top: 50%;
        transform: translateY(-50%);
        width: min(420px, calc(100vw - 2rem));
        max-height: 96vh;
        overflow: auto;
      }
      .modal__cabecera {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        margin: 0;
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
      .edicion__campos {
        display: grid;
        gap: 0.75rem;
      }
      .edicion__campos label {
        display: grid;
        gap: 0.3rem;
        font-size: 0.9rem;
      }
      .edicion__campos input,
      .edicion__campos textarea {
        font: inherit;
        border: 1px solid #d5c4b4;
        border-radius: 10px;
        padding: 0.6rem 0.75rem;
        background: #fff;
      }
      .edicion__campos .check {
        display: flex;
        align-items: center;
        gap: 0.5rem;
      }
      .edicion__campos .check input {
        width: auto;
      }
      .aviso-error {
        margin: 0;
        padding: 0.7rem 0.85rem;
        border-radius: 10px;
        border: 1px solid rgba(139, 30, 24, 0.28);
        background: rgba(139, 30, 24, 0.08);
        color: #8b1e18;
        font-size: 0.92rem;
        font-weight: 600;
      }
      .aviso-resumen {
        margin-bottom: 0.85rem;
      }
      .acciones {
        display: flex;
        gap: 0.75rem;
        flex-wrap: wrap;
      }
    `,
  ],
})
export class ProveedoresComponent implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly tutorial = inject(TutorialService);
  private resumenSub: Subscription | null = null;

  /** Periodo en ASCII: la plantilla no puede llamar `año()`. */
  readonly anio = signal(new Date().getFullYear());
  readonly mes = signal(new Date().getMonth() + 1);
  readonly resumen = signal<ResumenEntradas | null>(null);
  readonly errorResumen = signal('');
  readonly proveedores = signal<Proveedor[]>([]);
  readonly mostrarNuevo = signal(false);
  readonly editando = signal<Proveedor | null>(null);
  readonly comprando = signal<Proveedor | null>(null);
  readonly altaCompra = signal(false);
  readonly pagando = signal<Proveedor | null>(null);
  @ViewChild(FormularioCompraComponent) private formCompra?: FormularioCompraComponent;
  readonly errorEdicion = signal('');
  edicion = { id: '', nombre: '', nit: '', telefono: '', contacto: '', notas: '', activo: true };

  constructor() {
    effect(() => {
      const paso = this.tutorial.pasoActual();
      if (this.tutorial.abierto() && paso?.id === 'form-proveedor') {
        this.mostrarNuevo.set(true);
      }
    });
  }

  ngOnInit() {
    const ahora = new Date();
    this.anio.set(ahora.getFullYear());
    this.mes.set(ahora.getMonth() + 1);
    this.cargarProveedores();
    this.cargarResumen();
  }

  aplicarPeriodo(periodo: PeriodoSeleccionado) {
    this.anio.set(periodo.año);
    this.mes.set(periodo.mes);
    this.cargarResumen();
  }

  ngOnDestroy() {
    this.resumenSub?.unsubscribe();
  }

  cargarResumen() {
    this.resumenSub?.unsubscribe();
    this.errorResumen.set('');
    const anioPedido = this.anio();
    const mesPedido = this.mes();
    const params = new URLSearchParams();
    params.set('año', String(anioPedido));
    params.set('mes', String(mesPedido));
    this.resumenSub = this.api.get<ResumenEntradas>(`/api/entradas/resumen?${params}`).subscribe({
      next: (r) => {
        if (r.año !== this.anio() || r.mes !== this.mes()) return;
        this.errorResumen.set('');
        this.resumen.set(r);
      },
      error: () => {
        if (anioPedido !== this.anio() || mesPedido !== this.mes()) return;
        this.errorResumen.set('No se pudo cargar el resumen.');
      },
    });
  }

  cargarProveedores() {
    this.api.get<Proveedor[]>('/api/proveedores').subscribe({
      next: (p) => this.proveedores.set(p ?? []),
      error: () => this.proveedores.set([]),
    });
  }

  abrirNuevo() {
    this.mostrarNuevo.set(true);
  }

  cerrarNuevo() {
    this.mostrarNuevo.set(false);
  }

  onCreado(_: Proveedor) {
    this.cerrarNuevo();
    this.cargarProveedores();
  }

  editar(p: Proveedor) {
    this.errorEdicion.set('');
    this.editando.set(p);
    this.edicion = { ...p };
  }

  cerrarEdicion() {
    this.editando.set(null);
    this.errorEdicion.set('');
  }

  guardarEdicion() {
    const id = this.edicion.id;
    this.errorEdicion.set('');
    this.api.put(`/api/proveedores/${id}`, this.edicion).subscribe({
      next: () => {
        this.cerrarEdicion();
        this.cargarProveedores();
      },
      error: (e) => {
        const msg = e?.error?.error;
        this.errorEdicion.set(typeof msg === 'string' && msg.trim() ? msg : 'No se pudieron guardar los cambios.');
      },
    });
  }

  desactivar(p: Proveedor) {
    this.api.put(`/api/proveedores/${p.id}`, { ...p, activo: false }).subscribe({
      next: () => this.cargarProveedores(),
    });
  }

  abrirCompra(p: Proveedor) {
    this.altaCompra.set(false);
    this.comprando.set(p);
  }

  cerrarCompra() {
    this.altaCompra.set(false);
    this.comprando.set(null);
  }

  onFondoCompra() {
    if (this.altaCompra()) {
      this.altaCompra.set(false);
      return;
    }
    this.cerrarCompra();
  }

  onProductoCompraCreado(producto: Producto) {
    this.formCompra?.onProductoCreado(producto);
    this.altaCompra.set(false);
  }

  onCompraGuardada() {
    this.cerrarCompra();
    this.cargarProveedores();
    this.cargarResumen();
  }

  abrirPago(p: Proveedor) {
    this.pagando.set(p);
  }

  cerrarPago() {
    this.pagando.set(null);
  }

  onPagoRegistrado() {
    this.cerrarPago();
    this.cargarProveedores();
  }
}
