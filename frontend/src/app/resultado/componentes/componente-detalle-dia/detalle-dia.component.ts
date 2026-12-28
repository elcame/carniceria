import { DecimalPipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { VentaDia } from '../../models/resultado';

@Component({
  selector: 'app-detalle-dia',
  standalone: true,
  imports: [DecimalPipe],
  template: `
    @if (ventas().length === 0) {
      <p class="vacio">Ese día no tiene ventas vigentes.</p>
    } @else {
      <ul class="tickets">
        @for (v of ventas(); track v.id) {
          <li>
            <div class="ticket__cabecera">
              <strong>#{{ v.consecutivo }}</strong>
              <span>{{ v.clienteNombre || 'Sin cliente' }}</span>
              <span class="hora">{{ v.hora }}</span>
              <span class="total">{{ v.total | number: '1.0-0' }}</span>
            </div>
            <ul class="lineas">
              @for (it of v.items; track $index) {
                <li>
                  <span>{{ it.nombre }}</span>
                  <span class="cant">{{ it.cantidad | number: '1.0-1' }} {{ it.unidad }}</span>
                  <span class="sub">{{ it.subtotal | number: '1.0-0' }}</span>
                </li>
              }
            </ul>
          </li>
        }
      </ul>
    }
  `,
  styles: [
    `
      .vacio {
        margin: 0;
        color: var(--muted);
      }
      .tickets {
        list-style: none;
        margin: 0;
        padding: 0;
        display: grid;
        gap: 0.65rem;
      }
      .ticket__cabecera {
        display: flex;
        align-items: baseline;
        gap: 0.75rem;
        flex-wrap: wrap;
      }
      .ticket__cabecera strong {
        font-variant-numeric: tabular-nums;
      }
      .hora,
      .ticket__cabecera span {
        color: var(--muted);
        font-size: 0.88rem;
      }
      .total {
        margin-left: auto;
        color: var(--ink);
        font-weight: 700;
        font-variant-numeric: tabular-nums;
      }
      .lineas {
        list-style: none;
        margin: 0.35rem 0 0;
        padding: 0;
        display: grid;
        gap: 0.2rem;
      }
      .lineas li {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto auto;
        gap: 0.75rem;
        align-items: baseline;
        font-size: 0.92rem;
      }
      .cant,
      .sub {
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }
      .sub {
        min-width: 4.5rem;
        text-align: right;
        font-weight: 650;
      }
    `,
  ],
})
export class DetalleDiaComponent {
  readonly ventas = input<VentaDia[]>([]);
}
