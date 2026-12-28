import { DecimalPipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { Gasto, etiquetaCategoria } from '../../models/resultado';

@Component({
  selector: 'app-listado-gastos',
  standalone: true,
  imports: [DecimalPipe],
  template: `
    <div class="listado">
      <div class="listado__cabecera">
        <h2>Gastos del periodo</h2>
        <span class="listado__conteo">{{ gastos().length }} gastos</span>
      </div>

      @if (gastos().length === 0) {
        <div class="vacio">
          <p class="vacio__titulo">Sin gastos en este periodo</p>
          <p>Registre luz, arriendo, agua u otro con <strong>Nuevo gasto</strong>.</p>
        </div>
      } @else {
        <div class="tabla-wrap">
          <table>
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Categoría</th>
                <th class="num">Monto</th>
                <th>Detalle</th>
              </tr>
            </thead>
            <tbody>
              @for (g of gastos(); track g.id) {
                <tr>
                  <td class="cuando">{{ g.fecha }}</td>
                  <td>{{ etiqueta(g.categoria) }}</td>
                  <td class="num">{{ g.monto | number: '1.0-0' }}</td>
                  <td>{{ detalle(g) }}</td>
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
      .cuando {
        white-space: nowrap;
      }
    `,
  ],
})
export class ListadoGastosComponent {
  readonly gastos = input<Gasto[]>([]);

  etiqueta(id: string) {
    return etiquetaCategoria(id);
  }

  detalle(g: Gasto) {
    return g.nombreEmpleado || g.nota || '—';
  }
}
