import { DecimalPipe } from '@angular/common';
import { Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LineaTicket } from '../../models/venta';
import {
  BuscadorOpcionesComponent,
  OpcionBuscador,
} from '../componente-buscador/buscador-opciones.component';

/** Existencia mínima para armar líneas del ticket. */
export interface ProductoVentaOpcion {
  productoId: string;
  numero?: number;
  nombre: string;
  unidad: string;
  uso?: 'terminado' | 'preparacion';
  cantidad: string | number;
  precioVenta: string | number;
}

@Component({
  selector: 'app-lineas-venta',
  standalone: true,
  imports: [FormsModule, DecimalPipe, BuscadorOpcionesComponent],
  template: `
    <div class="lineas" data-testid="lineas-venta">
      <div class="usos" role="radiogroup" aria-label="Tipo de producto">
        <label class="uso" [class.uso--activo]="uso() === 'terminado'">
          <input type="radio" name="usoVenta" value="terminado" [ngModel]="uso()" (ngModelChange)="cambiarUso($event)" />
          Producto terminado
        </label>
        <label class="uso" [class.uso--activo]="uso() === 'preparacion'">
          <input
            type="radio"
            name="usoVenta"
            value="preparacion"
            [ngModel]="uso()"
            (ngModelChange)="cambiarUso($event)"
          />
          Preparación
        </label>
      </div>
      <form class="alta" (ngSubmit)="agregar()">
        <label class="campo campo--producto">
          <span>Producto</span>
          <app-buscador-opciones
            [opciones]="opcionesProducto()"
            [valorId]="productoId"
            placeholder="Escriba para buscar producto"
            testId="venta-producto"
            (valorIdChange)="onProductoElegido($event)"
          />
        </label>
        <label class="campo">
          <span>
            Cantidad
            @if (productoId && disponibleDe(productoId) > 0) {
              <em class="tope">máx. {{ peso(disponibleDe(productoId)) }} {{ unidadSeleccionada() }}</em>
            }
          </span>
          <input
            type="number"
            step="0.001"
            min="0.001"
            [attr.max]="productoId && disponibleDe(productoId) > 0 ? disponibleDe(productoId) : null"
            [(ngModel)]="cantidad"
            name="cantidad"
            required
            data-testid="venta-cantidad"
            (ngModelChange)="onCantidadChange($event)"
          />
        </label>
        <label class="campo">
          <span>Precio</span>
          <input
            type="number"
            step="1"
            min="0"
            [(ngModel)]="precio"
            name="precio"
            required
          />
        </label>
        <button class="btn" type="submit" [disabled]="!puedeAgregar()">Agregar</button>
      </form>

      @if (error()) {
        <p class="aviso-error" role="alert">{{ error() }}</p>
      }

      @if (lineas().length === 0) {
        <p class="vacio">Sin líneas en el ticket.</p>
      } @else {
        <ul class="lista">
          @for (l of lineas(); track $index) {
            <li>
              <div class="lista__texto">
                <strong>{{ l.nombre }}</strong>
                <span>
                  {{ l.cantidad }} × {{ l.precioUnitario | number: '1.0-0' }}
                  = {{ l.cantidad * l.precioUnitario | number: '1.0-0' }}
                </span>
              </div>
              <button type="button" class="link" (click)="quitar($index)">Quitar</button>
            </li>
          }
        </ul>
      }
    </div>
  `,
  styles: [
    `
      .lineas {
        display: grid;
        gap: 0.85rem;
      }
      .usos {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.45rem;
      }
      .uso {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.4rem;
        min-height: 2.4rem;
        padding: 0.4rem 0.6rem;
        border: 1px solid #d5c4b4;
        border-radius: 10px;
        background: #fff;
        color: #5a4338;
        font-size: 0.88rem;
        font-weight: 650;
        cursor: pointer;
      }
      .uso input {
        accent-color: #8b1e18;
      }
      .uso--activo {
        border-color: #8b1e18;
        background: rgba(139, 30, 24, 0.08);
        color: #8b1e18;
      }
      .alta {
        display: grid;
        grid-template-columns: minmax(0, 1.6fr) minmax(5.5rem, 0.7fr) minmax(5.5rem, 0.7fr) auto;
        gap: 0.65rem;
        align-items: end;
      }
      .campo {
        display: grid;
        gap: 0.3rem;
        font-size: 0.88rem;
        min-width: 0;
      }
      .campo > span {
        font-weight: 600;
        color: #5a4338;
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        gap: 0.35rem;
      }
      .tope {
        font-style: normal;
        font-weight: 600;
        font-size: 0.78rem;
        color: var(--muted);
        font-variant-numeric: tabular-nums;
      }
      .campo select,
      .campo input {
        font: inherit;
        border: 1px solid #d5c4b4;
        border-radius: 10px;
        padding: 0.65rem 0.8rem;
        background: #fff;
        min-height: 2.65rem;
        width: 100%;
        box-sizing: border-box;
      }
      .btn {
        font: inherit;
        border: 1px solid #d5c4b4;
        border-radius: 10px;
        padding: 0.65rem 1rem;
        background: #fff;
        cursor: pointer;
        font-weight: 600;
        min-height: 2.65rem;
        white-space: nowrap;
      }
      .btn:hover:not(:disabled) {
        background: rgba(139, 30, 24, 0.05);
      }
      .btn:disabled {
        opacity: 0.55;
        cursor: not-allowed;
      }
      .aviso-error {
        margin: 0;
        padding: 0.5rem 0.7rem;
        border-radius: 10px;
        border: 1px solid rgba(139, 30, 24, 0.28);
        background: rgba(139, 30, 24, 0.08);
        color: #8b1e18;
        font-size: 0.88rem;
      }
      .vacio {
        margin: 0;
        color: var(--muted);
        font-size: 0.92rem;
      }
      .lista {
        list-style: none;
        margin: 0;
        padding: 0;
        display: grid;
        gap: 0.45rem;
      }
      .lista li {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        padding: 0.65rem 0.75rem;
        border: 1px solid rgba(217, 203, 189, 0.85);
        border-radius: 10px;
        background: rgba(247, 241, 232, 0.35);
      }
      .lista__texto {
        display: grid;
        gap: 0.15rem;
        min-width: 0;
      }
      .lista__texto strong {
        font-weight: 650;
      }
      .lista__texto span {
        color: var(--muted);
        font-size: 0.9rem;
        font-variant-numeric: tabular-nums;
      }
      .link {
        border: 0;
        background: none;
        color: #8b1e18;
        font: inherit;
        font-weight: 600;
        cursor: pointer;
        padding: 0;
        white-space: nowrap;
      }
      .link:hover {
        text-decoration: underline;
      }
      @media (max-width: 640px) {
        .alta {
          grid-template-columns: 1fr 1fr;
        }
        .campo--producto {
          grid-column: 1 / -1;
        }
        .btn {
          grid-column: 1 / -1;
        }
      }
    `,
  ],
})
export class LineasVentaComponent {
  readonly productos = input<ProductoVentaOpcion[]>([]);
  readonly lineas = input<LineaTicket[]>([]);
  readonly lineasChange = output<LineaTicket[]>();

  productoId = '';
  cantidad = 1;
  precio = 0;
  readonly uso = signal<'terminado' | 'preparacion'>('terminado');
  readonly error = signal('');

  readonly opcionesProducto = computed<OpcionBuscador[]>(() =>
    this.productos()
      .filter((p) => (p.uso ?? 'terminado') === this.uso() && this.disponibleDe(p.productoId) > 0)
      .map((p) => ({
        id: p.productoId,
        etiqueta: this.etiqueta(p),
        detalle: `${this.peso(p.cantidad)} ${p.unidad}`,
      })),
  );

  cambiarUso(valor: 'terminado' | 'preparacion') {
    this.uso.set(valor);
    this.error.set('');
    const elegido = this.productos().find((p) => p.productoId === this.productoId);
    if (elegido && (elegido.uso ?? 'terminado') !== valor) {
      this.productoId = '';
      this.precio = 0;
      this.cantidad = 1;
    }
  }

  etiqueta(p: ProductoVentaOpcion): string {
    return p.numero ? `#${p.numero} ${p.nombre}` : p.nombre;
  }

  peso(cantidad: string | number): string {
    const n = Number(cantidad);
    if (!Number.isFinite(n)) return '0';
    const redondo = Math.round(n * 10) / 10;
    return Number.isInteger(redondo) ? String(redondo) : redondo.toFixed(1);
  }

  unidadSeleccionada(): string {
    const p = this.productos().find((x) => x.productoId === this.productoId);
    return p?.unidad ?? '';
  }

  /** Stock en inventario menos lo ya cargado en el ticket. */
  disponibleDe(productoId: string): number {
    if (!productoId) return 0;
    const p = this.productos().find((x) => x.productoId === productoId);
    if (!p) return 0;
    const stock = Number(p.cantidad);
    if (!Number.isFinite(stock) || stock <= 0) return 0;
    const enTicket = this.lineas()
      .filter((l) => l.productoId === productoId)
      .reduce((acc, l) => acc + l.cantidad, 0);
    return Math.max(0, round3(stock - enTicket));
  }

  onProductoElegido(productoId: string) {
    this.error.set('');
    this.productoId = productoId ?? '';
    const p = this.productos().find((x) => x.productoId === this.productoId);
    if (!p) {
      this.precio = 0;
      this.cantidad = 1;
      return;
    }
    const n = Number(p.precioVenta);
    this.precio = Number.isFinite(n) ? n : 0;
    const max = this.disponibleDe(this.productoId);
    // Tope editable: deja la cantidad en el máximo disponible (o 0 si no hay).
    this.cantidad = max > 0 ? max : 0;
  }

  onCantidadChange(raw: number | string) {
    this.error.set('');
    const n = Number(raw);
    if (!Number.isFinite(n)) return;
    const max = this.disponibleDe(this.productoId);
    if (max > 0 && n > max) {
      this.cantidad = max;
      this.error.set(`La cantidad no puede superar el inventario (${max} ${this.unidadSeleccionada()}).`);
    }
  }

  puedeAgregar(): boolean {
    if (!this.productoId) return false;
    const max = this.disponibleDe(this.productoId);
    const cantidad = Number(this.cantidad);
    return max > 0 && Number.isFinite(cantidad) && cantidad > 0 && cantidad <= max;
  }

  agregar() {
    this.error.set('');
    const p = this.productos().find((x) => x.productoId === this.productoId);
    if (!p) return;
    const cantidad = Number(this.cantidad);
    const precioUnitario = Number(this.precio);
    const max = this.disponibleDe(p.productoId);
    if (!Number.isFinite(cantidad) || cantidad <= 0) return;
    if (!Number.isFinite(precioUnitario) || precioUnitario < 0) return;
    if (cantidad > max) {
      this.error.set(`Solo hay ${max} ${p.unidad} disponibles.`);
      this.cantidad = max > 0 ? max : 0;
      return;
    }

    this.lineasChange.emit([
      ...this.lineas(),
      {
        productoId: p.productoId,
        nombre: this.etiqueta(p),
        cantidad,
        precioUnitario,
      },
    ]);
    this.productoId = '';
    this.cantidad = 1;
    this.precio = 0;
  }

  quitar(index: number) {
    this.error.set('');
    this.lineasChange.emit(this.lineas().filter((_, i) => i !== index));
  }
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}
