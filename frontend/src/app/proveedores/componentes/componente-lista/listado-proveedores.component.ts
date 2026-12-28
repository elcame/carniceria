import { CurrencyPipe } from '@angular/common';
import { Component, input, output, signal } from '@angular/core';
import { Proveedor } from '../../models/proveedor';
import { HistorialComprasComponent } from '../componente-historial-compras/historial-compras.component';

@Component({
  selector: 'app-listado-proveedores',
  standalone: true,
  imports: [HistorialComprasComponent, CurrencyPipe],
  template: `
    <div class="listado" data-tour="tabla-proveedores">
      <div class="listado__cabecera">
        <h2>Listado</h2>
        <span class="listado__conteo">{{ proveedores().length }} registrados</span>
      </div>

      @if (proveedores().length === 0) {
        <div class="vacio">
          <p class="vacio__titulo">Aún no hay proveedores</p>
          <p>Pulse <strong>Nuevo proveedor</strong> para registrar el primero. Luego lo verá aquí y en el ingreso.</p>
        </div>
      } @else {
        <div class="tabla-wrap">
          <table>
            <thead>
              <tr>
                <th class="col-expandir"></th>
                <th>Nombre</th>
                <th>NIT</th>
                <th>Teléfono</th>
                <th>Contacto</th>
                <th>Estado</th>
                <th>Saldo</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              @for (p of proveedores(); track p.id) {
                <tr [class.inactivo]="!p.activo" [class.abierta]="expandidoId() === p.id">
                  <td class="col-expandir">
                    <button
                      type="button"
                      class="expandir"
                      (click)="alternar(p.id)"
                      [attr.aria-expanded]="expandidoId() === p.id"
                      [attr.aria-label]="expandidoId() === p.id ? 'Ocultar compras' : 'Ver compras'"
                    >
                      {{ expandidoId() === p.id ? '▾' : '▸' }}
                    </button>
                  </td>
                  <td class="nombre">
                    <div class="nombre-celda">
                      <span>{{ p.nombre }}</span>
                      <span class="codigo">#{{ p.numero }}</span>
                    </div>
                  </td>
                  <td>{{ p.nit || '—' }}</td>
                  <td>{{ p.telefono || '—' }}</td>
                  <td>{{ p.contacto || '—' }}</td>
                  <td>
                    <span class="estado" [class.estado--activo]="p.activo" [class.estado--off]="!p.activo">
                      {{ p.activo ? 'Activo' : 'Inactivo' }}
                    </span>
                  </td>
                  <td>{{ saldo(p) | currency: 'COP' : 'symbol-narrow' : '1.0-0' }}</td>
                  <td class="acciones-celda">
                    @if (p.activo) {
                      <button type="button" class="btn primario" (click)="comprar.emit(p)">Comprar</button>
                    }
                    <button type="button" class="btn" (click)="editar.emit(p)">Editar</button>
                    @if (saldo(p) > 0) {
                      <button type="button" class="btn" (click)="pagar.emit(p)">Pagar</button>
                    }
                    @if (p.activo) {
                      <button type="button" class="btn" (click)="desactivar.emit(p)">Desactivar</button>
                    }
                  </td>
                </tr>
                @if (expandidoId() === p.id) {
                  <tr class="fila-historial">
                    <td colspan="8">
                      <app-historial-compras [proveedorId]="p.id" [anio]="anio()" [mes]="mes()" />
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>
      }
    </div>
  `,
  styles: [
    `
      .listado {
        background: var(--paper);
        border: 1px solid var(--line);
        border-radius: 14px;
        padding: 1rem 1.05rem 1.1rem;
        box-shadow: 0 10px 28px rgba(26, 12, 9, 0.04);
        min-width: 0;
      }
      .listado__cabecera {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 0.75rem;
        margin-bottom: 0.85rem;
      }
      .listado__cabecera h2 {
        margin: 0;
        font-size: 1.25rem;
      }
      .listado__conteo {
        font-size: 0.85rem;
        color: var(--muted);
      }
      .vacio {
        padding: 2rem 1.25rem;
        text-align: center;
        border: 1px dashed #d5c4b4;
        border-radius: 12px;
        background: rgba(247, 241, 232, 0.55);
        display: grid;
        gap: 0.65rem;
        justify-items: center;
      }
      .vacio__titulo {
        margin: 0;
        font-family: 'Fraunces', serif;
        font-size: 1.15rem;
      }
      .vacio p {
        margin: 0;
        color: var(--muted);
        font-size: 0.95rem;
        max-width: 28rem;
      }
      .tabla-wrap {
        overflow-x: auto;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        background: transparent;
      }
      th {
        font-size: 0.78rem;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: var(--muted);
        font-weight: 600;
        border-bottom: 1px solid var(--line);
        padding: 0.55rem 0.45rem;
        text-align: left;
      }
      td {
        padding: 0.75rem 0.45rem;
        border-bottom: 1px solid rgba(217, 203, 189, 0.7);
        vertical-align: middle;
      }
      tr.inactivo td {
        opacity: 0.62;
      }
      tr.abierta td {
        border-bottom-color: transparent;
      }
      tr.fila-historial td {
        padding-top: 0;
        opacity: 1;
      }
      .col-expandir {
        width: 2.4rem;
        padding-right: 0;
      }
      .expandir {
        width: 1.85rem;
        height: 1.85rem;
        border: 1px solid #d5c4b4;
        border-radius: 8px;
        background: #fff;
        color: #5a4338;
        cursor: pointer;
        font-size: 0.85rem;
        line-height: 1;
      }
      .expandir:hover {
        border-color: #c45c52;
        color: #8b1e18;
      }
      .nombre {
        font-weight: 600;
      }
      .estado {
        display: inline-flex;
        align-items: center;
        padding: 0.2rem 0.55rem;
        border-radius: 999px;
        font-size: 0.8rem;
        font-weight: 600;
      }
      .estado--activo {
        background: rgba(47, 93, 58, 0.12);
        color: #2f5d3a;
      }
      .estado--off {
        background: rgba(107, 86, 72, 0.12);
        color: #6b5648;
      }
      .acciones-celda {
        display: flex;
        flex-wrap: wrap;
        gap: 0.4rem;
        justify-content: flex-end;
      }
      .acciones-celda .btn {
        min-height: 2.1rem;
        padding: 0.3rem 0.65rem;
      }
      .nombre-celda {
        display: flex;
        flex-direction: column;
        gap: 0.12rem;
      }
      .codigo {
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 0.75rem;
        color: var(--muted);
        letter-spacing: 0.02em;
        font-weight: 500;
      }
    `,
  ],
})
export class ListadoProveedoresComponent {
  readonly proveedores = input<Proveedor[]>([]);
  /** Año del periodo, para el historial. En plantilla se llama `anio`. */
  readonly anio = input(new Date().getFullYear());
  readonly mes = input(new Date().getMonth() + 1);
  readonly editar = output<Proveedor>();
  readonly desactivar = output<Proveedor>();
  readonly comprar = output<Proveedor>();
  readonly pagar = output<Proveedor>();

  saldo(p: Proveedor) {
    return Number(p.saldo ?? 0);
  }

  readonly expandidoId = signal<string | null>(null);

  alternar(id: string) {
    this.expandidoId.update((actual) => (actual === id ? null : id));
  }
}
