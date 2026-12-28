import { DecimalPipe } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { Venta } from '../../models/venta';

@Component({
  selector: 'app-listado-ventas',
  standalone: true,
  imports: [DecimalPipe],
  template: `
    <div class="listado" data-testid="tabla-ventas-hoy">
      <div class="listado__cabecera">
        <h2>Hoy</h2>
        <span class="listado__conteo">{{ ventas().length }} ventas</span>
      </div>

      @if (ventas().length === 0) {
        <div class="vacio">
          <p class="vacio__titulo">Sin ventas hoy</p>
          <p>Las ventas del día aparecerán aquí al cobrar el primer ticket.</p>
        </div>
      } @else {
        <div class="tabla-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Cliente</th>
                <th class="num">Total</th>
                <th class="num">Pagado</th>
                <th class="num">Saldo</th>
                <th>Estado</th>
                <th class="acciones-th">Acciones</th>
              </tr>
            </thead>
            <tbody>
              @for (v of ventas(); track v.id) {
                <tr [class.anulada]="v.estado !== 'vigente'">
                  <td class="consecutivo">#{{ v.consecutivo }}</td>
                  <td>{{ v.clienteNombre || '—' }}</td>
                  <td class="num dinero">{{ v.total | number: '1.0-0' }}</td>
                  <td class="num dinero">{{ v.pagado | number: '1.0-0' }}</td>
                  <td class="num dinero">{{ v.saldo | number: '1.0-0' }}</td>
                  <td>
                    <span
                      class="estado"
                      [class.estado--vigente]="v.estado === 'vigente'"
                      [class.estado--anulada]="v.estado !== 'vigente'"
                    >
                      {{ v.estado }}
                    </span>
                  </td>
                  <td class="acciones-celda">
                    @if (v.estado === 'vigente') {
                      <button type="button" class="link" (click)="anular.emit(v.id)">Anular</button>
                    }
                    <button type="button" class="link" (click)="reimprimir.emit(v.id)">Reimprimir</button>
                  </td>
                </tr>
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
        font-family: 'Fraunces', serif;
        font-size: 1.25rem;
        font-weight: 500;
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
        gap: 0.55rem;
        justify-items: center;
      }
      .vacio__titulo {
        margin: 0;
        font-family: 'Fraunces', serif;
        font-size: 1.1rem;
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
        font-size: 0.72rem;
        letter-spacing: 0.05em;
        text-transform: uppercase;
        color: var(--muted);
        font-weight: 650;
        border-bottom: 1px solid var(--line);
        padding: 0.55rem 0.55rem;
        text-align: left;
        white-space: nowrap;
      }
      th.num,
      td.num {
        text-align: right;
        font-variant-numeric: tabular-nums;
      }
      th.acciones-th {
        text-align: right;
      }
      td {
        padding: 0.85rem 0.55rem;
        border-bottom: 1px solid rgba(217, 203, 189, 0.65);
        vertical-align: middle;
      }
      tbody tr:hover td {
        background: rgba(139, 30, 24, 0.035);
      }
      tbody tr:last-child td {
        border-bottom-color: transparent;
      }
      tr.anulada td {
        opacity: 0.62;
      }
      .consecutivo {
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 0.9rem;
        font-weight: 600;
      }
      .dinero {
        font-weight: 600;
      }
      .estado {
        display: inline-flex;
        align-items: center;
        padding: 0.2rem 0.55rem;
        border-radius: 999px;
        font-size: 0.8rem;
        font-weight: 600;
        text-transform: capitalize;
      }
      .estado--vigente {
        background: rgba(47, 93, 58, 0.12);
        color: #2f5d3a;
      }
      .estado--anulada {
        background: rgba(139, 30, 24, 0.12);
        color: #8b1e18;
      }
      .acciones-celda {
        display: flex;
        flex-wrap: wrap;
        gap: 0.55rem;
        justify-content: flex-end;
        white-space: nowrap;
      }
    `,
  ],
})
export class ListadoVentasComponent {
  readonly ventas = input<Venta[]>([]);
  readonly anular = output<string>();
  readonly reimprimir = output<string>();
}
