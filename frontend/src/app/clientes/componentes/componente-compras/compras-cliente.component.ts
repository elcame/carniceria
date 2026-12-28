import { DecimalPipe } from '@angular/common';
import { Component, effect, input, output, signal } from '@angular/core';
import { DetalleCompraComponent } from '../componente-detalle-compra/detalle-compra.component';
import { Cliente, CompraCliente } from '../../models/cliente';

@Component({
  selector: 'app-compras-cliente',
  standalone: true,
  imports: [DecimalPipe, DetalleCompraComponent],
  template: `
    <div class="listado">
      <div class="listado__cabecera">
        <h2>Compras</h2>
        <span class="listado__conteo">
          @if (cliente(); as c) {
            {{ c.nombre }} · {{ compras().length }} compras
          } @else {
            Elija un cliente
          }
        </span>
      </div>

      @if (!cliente()) {
        <div class="vacio">
          <p class="vacio__titulo">Ningún cliente seleccionado</p>
          <p>Use <strong>Ver compras</strong> en la lista. Ahí puede abrir cada compra, ver qué llevó y descargar la factura.</p>
        </div>
      } @else if (compras().length === 0) {
        <div class="vacio">
          <p class="vacio__titulo">Sin compras</p>
          <p>{{ cliente()!.nombre }} todavía no tiene ventas registradas.</p>
        </div>
      } @else {
        <div class="tabla-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th class="num">Total</th>
                <th class="num">Debe</th>
                <th>Estado</th>
                <th>Fecha</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (c of compras(); track c.ventaId) {
                <tr>
                  <td class="nombre">#{{ c.consecutivo }}</td>
                  <td class="num">{{ c.total | number: '1.0-0' }}</td>
                  <td class="num" [class.debe]="numero(c.saldo) > 0">
                    {{ numero(c.saldo) > 0 ? (c.saldo | number: '1.0-0') : '—' }}
                  </td>
                  <td>
                    <span
                      class="estado"
                      [class.estado--pagada]="pagada(c)"
                      [class.estado--debe]="numero(c.saldo) > 0 && c.estado === 'vigente'"
                    >
                      {{ etiquetaEstado(c) }}
                    </span>
                  </td>
                  <td class="cuando">{{ cuando(c.creadaEn) }}</td>
                  <td class="acciones">
                    <button type="button" class="btn-fila" (click)="alternar(c.ventaId)">
                      {{ abierta() === c.ventaId ? 'Ocultar' : 'Detalle' }}
                    </button>
                    @if (numero(c.saldo) > 0 && c.estado === 'vigente') {
                      <button type="button" class="btn-fila btn-fila--pago" (click)="abonar.emit(c)">Abonar</button>
                    }
                  </td>
                </tr>
                @if (abierta() === c.ventaId) {
                  <tr class="fila-detalle">
                    <td colspan="6">
                      <app-detalle-compra [ventaId]="c.ventaId" />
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
        padding: 1.15rem 1.25rem 1.2rem;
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
        font-size: 1.2rem;
      }
      .listado__conteo {
        font-size: 0.9rem;
        color: var(--muted);
      }
      .vacio {
        padding: 2rem 1rem;
        text-align: center;
        border: 1px dashed #d5c4b4;
        border-radius: 12px;
        background: rgba(247, 241, 232, 0.55);
      }
      .vacio__titulo {
        margin: 0 0 0.35rem;
        font-family: 'Fraunces', serif;
        font-size: 1.1rem;
      }
      .vacio p {
        margin: 0;
        color: var(--muted);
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
        font-size: 0.75rem;
        letter-spacing: 0.05em;
        text-transform: uppercase;
        color: var(--muted);
        font-weight: 600;
        border-bottom: 1px solid var(--line);
        padding: 0.8rem 0.45rem;
        text-align: left;
      }
      td {
        padding: 0.85rem 0.45rem;
        border-bottom: 1px solid rgba(217, 203, 189, 0.7);
      }
      tbody tr:last-child td {
        border-bottom: 0;
      }
      th.num,
      td.num {
        text-align: right;
        font-variant-numeric: tabular-nums;
      }
      .nombre {
        font-weight: 650;
      }
      .debe {
        color: #8b1e18;
        font-weight: 700;
      }
      .cuando {
        color: var(--muted);
        white-space: nowrap;
      }
      .estado {
        display: inline-flex;
        align-items: center;
        min-height: 1.5rem;
        padding: 0.1rem 0.5rem;
        border-radius: 999px;
        background: rgba(90, 67, 56, 0.08);
        color: #5a4338;
        font-size: 0.8rem;
        font-weight: 650;
      }
      .estado--pagada {
        background: rgba(47, 93, 58, 0.12);
        color: #2f5d3a;
      }
      .estado--debe {
        background: rgba(139, 30, 24, 0.1);
        color: #8b1e18;
      }
      .acciones {
        display: flex;
        justify-content: flex-end;
        gap: 0.4rem;
        white-space: nowrap;
      }
      .fila-detalle td {
        background: rgba(247, 241, 232, 0.65);
        padding-top: 0.35rem;
      }
      .btn-fila {
        border: 1px solid var(--line);
        background: #fff;
        color: var(--ink);
        border-radius: 999px;
        padding: 0.32rem 0.7rem;
        font: inherit;
        font-size: 0.82rem;
        font-weight: 650;
        cursor: pointer;
      }
      .btn-fila--pago {
        border-color: var(--accent);
        background: var(--accent);
        color: #fff7f0;
      }
      .btn-fila--pago:hover {
        border-color: #751812;
        background: #751812;
      }
    `,
  ],
})
export class ComprasClienteComponent {
  readonly cliente = input<Cliente | null>(null);
  readonly compras = input<CompraCliente[]>([]);
  readonly abonar = output<CompraCliente>();
  readonly abierta = signal<string | null>(null);

  constructor() {
    effect(() => {
      this.cliente()?.id;
      this.abierta.set(null);
    });
  }

  alternar(ventaId: string) {
    this.abierta.set(this.abierta() === ventaId ? null : ventaId);
  }

  numero(valor: string | number | null | undefined) {
    const n = Number(valor ?? 0);
    return Number.isFinite(n) ? n : 0;
  }

  pagada(c: CompraCliente) {
    return c.estado === 'vigente' && this.numero(c.saldo) <= 0;
  }

  etiquetaEstado(c: CompraCliente) {
    if (c.estado === 'anulada' || c.estado === 'anulado') return 'Anulada';
    if (this.pagada(c)) return 'Pagada';
    if (c.estado === 'vigente') return 'Por cobrar';
    return c.estado || '—';
  }

  cuando(valor: string) {
    if (!valor) return '—';
    return valor.replace('T', ' ').slice(0, 16);
  }
}
