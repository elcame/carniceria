import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Producto } from '../../inventario/models/producto';
import { MetodoPago } from '../../metodos-pago/models/metodo-pago';
import { ApiService } from '../../nucleo/api.service';
import { AuthService } from '../../nucleo/auth.service';
import { LineaCompra } from '../models/compra';
import { Proveedor } from '../models/proveedor';

function fechaLocal() {
  const d = new Date();
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mes}-${dia}`;
}

@Component({
  selector: 'app-formulario-compra',
  standalone: true,
  imports: [FormsModule, CurrencyPipe],
  template: `
    <form class="compra" (ngSubmit)="guardar()">
      <p class="compra__prov">Compra a <strong>{{ proveedor().nombre }}</strong></p>

      <div class="compra__cuerpo">
        <section class="compra__lista">
          <div class="prod-fila">
            <label class="campo campo--crece">
              <span>Producto</span>
              <select name="producto" [(ngModel)]="productoId">
                <option value="">Elija un producto</option>
                @for (p of productos(); track p.id) {
                  <option [value]="p.id">{{ p.nombre }} · {{ p.unidad }}</option>
                }
              </select>
            </label>
            <button type="button" class="btn" (click)="pedirAlta.emit()">Nuevo producto</button>
          </div>

          <div class="fila">
            <label class="campo">
              <span>Cantidad</span>
              <input type="number" min="0.001" step="0.001" name="cantidad" [(ngModel)]="cantidad" />
            </label>
            <label class="campo">
              <span>Costo unitario</span>
              <input type="number" min="0" step="1" name="costo" [(ngModel)]="costoUnitario" />
            </label>
          </div>
          <button type="button" class="btn agregar" (click)="agregar()">Agregar a la lista</button>

          <div class="lista-caja">
            @if (lineas().length === 0) {
              <p class="vacio">Agregue los productos de esta compra.</p>
            } @else {
              <ul class="lista">
                @for (l of lineas(); track l.productoId + $index) {
                  <li>
                    <span>{{ l.nombre }} · {{ l.cantidad }} {{ l.unidad }}</span>
                    <strong>{{ l.cantidad * l.costoUnitario | currency: 'COP' : 'symbol-narrow' : '1.0-0' }}</strong>
                    <button type="button" class="btn" (click)="quitar($index)">Quitar</button>
                  </li>
                }
              </ul>
            }
          </div>
          <p class="total">Total {{ total() | currency: 'COP' : 'symbol-narrow' : '1.0-0' }}</p>
        </section>

        <section class="compra__pago">
          <p class="pago__titulo">Cómo se paga</p>
          <div class="formas">
            <label class="opcion" [class.opcion--activa]="forma === 'contado'">
              <input type="radio" name="forma" value="contado" [(ngModel)]="forma" />
              Contado
            </label>
            <label class="opcion" [class.opcion--activa]="forma === 'credito'">
              <input type="radio" name="forma" value="credito" [(ngModel)]="forma" />
              Crédito
            </label>
          </div>

          @if (forma === 'contado' || Number(abono) > 0) {
            <label class="campo">
              <span>Método de pago</span>
              <select name="metodo" [(ngModel)]="metodoPagoId">
                <option value="">Elija un método</option>
                @for (m of metodos(); track m.id) {
                  <option [value]="m.id">{{ m.nombre }}</option>
                }
              </select>
            </label>
          }

          @if (forma === 'credito') {
            <label class="campo">
              <span>Abono inicial (opcional)</span>
              <input type="number" min="0" step="1" name="abono" [(ngModel)]="abono" />
            </label>
          }

          @if (forma === 'contado' || Number(abono) > 0) {
            <label class="campo">
              <span>Fecha del pago</span>
              <input type="date" name="fecha" [(ngModel)]="fechaPago" />
            </label>
          }

          @if (error()) {
            <p class="aviso" role="alert">{{ error() }}</p>
          }

          <div class="acciones">
            <button type="button" class="btn" (click)="cerrado.emit()" [disabled]="guardando()">Cancelar</button>
            <button type="submit" class="btn primario" [disabled]="guardando()">
              {{ guardando() ? 'Guardando…' : 'Guardar compra' }}
            </button>
          </div>
        </section>
      </div>
    </form>
  `,
  styles: [
    `
      :host {
        display: block;
        min-width: 0;
      }
      .compra {
        display: grid;
        gap: 0.9rem;
      }
      .compra__prov,
      .vacio,
      .total,
      .pago__titulo {
        margin: 0;
      }
      .compra__cuerpo {
        display: grid;
        grid-template-columns: minmax(0, 1.4fr) minmax(17rem, 0.8fr);
        gap: 1.15rem 1.4rem;
        align-items: start;
      }
      .compra__lista,
      .compra__pago {
        display: grid;
        gap: 0.75rem;
        min-width: 0;
      }
      .compra__pago {
        padding: 0.9rem;
        border: 1px solid var(--line);
        border-radius: 12px;
        background: rgba(247, 241, 232, 0.45);
      }
      .pago__titulo {
        font-weight: 700;
      }
      .prod-fila {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        gap: 0.55rem;
        align-items: end;
      }
      .fila {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.55rem;
      }
      .campo {
        display: grid;
        gap: 0.3rem;
        min-width: 0;
        font-size: 0.86rem;
        font-weight: 600;
        color: #5a4338;
      }
      .campo input,
      .campo select {
        width: 100%;
        margin: 0;
        min-height: 2.55rem;
        padding: 0.45rem 0.75rem;
        font: inherit;
        color: var(--ink);
        background: #fff;
        border: 1px solid #d5c4b4;
        border-radius: 10px;
      }
      .campo select {
        appearance: none;
        background-image: linear-gradient(45deg, transparent 50%, #8b1e18 50%),
          linear-gradient(135deg, #8b1e18 50%, transparent 50%);
        background-position:
          calc(100% - 16px) 50%,
          calc(100% - 11px) 50%;
        background-size:
          5px 5px,
          5px 5px;
        background-repeat: no-repeat;
        padding-right: 1.9rem;
      }
      .campo input:focus,
      .campo select:focus {
        outline: none;
        border-color: #c45c52;
        box-shadow: 0 0 0 3px rgba(196, 92, 82, 0.2);
      }
      .prod-fila .btn,
      .agregar {
        min-height: 2.55rem;
        white-space: nowrap;
      }
      .formas {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.5rem;
      }
      .opcion {
        display: flex;
        align-items: center;
        gap: 0.45rem;
        min-height: 2.45rem;
        padding: 0.4rem 0.65rem;
        border: 1px solid #d5c4b4;
        border-radius: 10px;
        background: #fff;
        font-weight: 600;
        cursor: pointer;
      }
      .opcion--activa {
        border-color: #c45c52;
        box-shadow: 0 0 0 3px rgba(196, 92, 82, 0.16);
      }
      .opcion input {
        width: 1rem;
        height: 1rem;
        margin: 0;
        accent-color: #8b1e18;
      }
      .lista-caja {
        min-height: 5.5rem;
        padding: 0.65rem;
        border: 1px dashed #d5c4b4;
        border-radius: 12px;
        background: #fff;
      }
      .lista {
        list-style: none;
        margin: 0;
        padding: 0;
        display: grid;
        gap: 0.4rem;
        max-height: 8.5rem;
        overflow: auto;
      }
      .lista li {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto auto;
        gap: 0.5rem;
        align-items: center;
      }
      .total {
        font-size: 1.15rem;
        font-weight: 700;
      }
      .aviso {
        margin: 0;
        color: #8b1e18;
        font-weight: 600;
      }
      .acciones {
        display: flex;
        justify-content: flex-end;
        gap: 0.55rem;
      }
      @media (max-width: 760px) {
        .compra__cuerpo,
        .prod-fila,
        .fila,
        .formas {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class FormularioCompraComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  readonly proveedor = input.required<Proveedor>();
  readonly cerrado = output<void>();
  readonly guardada = output<void>();
  readonly pedirAlta = output<void>();

  productos = signal<Producto[]>([]);
  metodos = signal<MetodoPago[]>([]);
  lineas = signal<LineaCompra[]>([]);
  error = signal('');
  guardando = signal(false);

  productoId = '';
  cantidad: number | null = null;
  costoUnitario: number | null = null;
  forma: 'contado' | 'credito' = 'contado';
  metodoPagoId = '';
  abono: number | null = 0;
  fechaPago = fechaLocal();
  readonly Number = Number;

  ngOnInit() {
    this.cargarProductos();
    this.api.get<MetodoPago[]>('/api/metodos-pago?activos=1').subscribe({
      next: (lista) => this.metodos.set(lista ?? []),
      error: () => this.error.set('No se pudieron cargar los métodos de pago'),
    });
  }

  cargarProductos() {
    this.api.get<Producto[]>('/api/productos').subscribe({
      next: (lista) => this.productos.set((lista ?? []).filter((p) => p.activo)),
      error: () => this.error.set('No se pudieron cargar los productos'),
    });
  }

  onProductoCreado(producto: Producto) {
    this.productos.update((lista) => (lista.some((p) => p.id === producto.id) ? lista : [...lista, producto]));
    this.productoId = producto.id;
    this.cargarProductos();
  }

  total() {
    return this.lineas().reduce((suma, l) => suma + l.cantidad * l.costoUnitario, 0);
  }

  agregar() {
    this.error.set('');
    const producto = this.productos().find((p) => p.id === this.productoId);
    const cantidad = Number(this.cantidad);
    const costo = Number(this.costoUnitario);
    if (!producto) {
      this.error.set('Elija un producto');
      return;
    }
    if (!Number.isFinite(cantidad) || cantidad <= 0) {
      this.error.set('La cantidad debe ser mayor que cero');
      return;
    }
    if (!Number.isFinite(costo) || costo < 0) {
      this.error.set('El costo unitario no puede ser negativo');
      return;
    }
    this.lineas.update((lista) => [
      ...lista,
      { productoId: producto.id, nombre: producto.nombre, unidad: producto.unidad, cantidad, costoUnitario: costo },
    ]);
    this.productoId = '';
    this.cantidad = null;
    this.costoUnitario = null;
  }

  quitar(indice: number) {
    this.lineas.update((lista) => lista.filter((_, i) => i !== indice));
  }

  guardar() {
    this.error.set('');
    const sucursalId = this.auth.sesion()?.sucursalActiva;
    if (!sucursalId) {
      this.error.set('Seleccione una sucursal activa');
      return;
    }
    if (this.lineas().length === 0) {
      this.error.set('Agregue al menos un producto');
      return;
    }
    const total = this.total();
    const abono = this.forma === 'contado' ? total : Number(this.abono ?? 0);
    if (this.forma === 'credito' && (!Number.isFinite(abono) || abono < 0 || abono > total)) {
      this.error.set('El abono inicial no puede superar el total');
      return;
    }
    if ((this.forma === 'contado' || abono > 0) && !this.metodoPagoId) {
      this.error.set('Elija el método de pago');
      return;
    }
    this.guardando.set(true);
    this.api
      .post('/api/compras', {
        sucursalId,
        proveedorId: this.proveedor().id,
        forma: this.forma,
        metodoPagoId: this.metodoPagoId || undefined,
        abono: String(abono),
        fechaPago: this.fechaPago,
        lineas: this.lineas().map((l) => ({
          productoId: l.productoId,
          cantidad: String(l.cantidad),
          costoUnitario: String(l.costoUnitario),
        })),
      })
      .subscribe({
        next: () => {
          this.guardando.set(false);
          this.guardada.emit();
        },
        error: (e) => {
          this.guardando.set(false);
          this.error.set(e.error?.error ?? 'No se pudo guardar la compra');
        },
      });
  }
}
