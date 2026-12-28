import { DecimalPipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { ResumenVentasDia } from '../../models/venta';

@Component({
  selector: 'app-cartas-resumen-ventas',
  standalone: true,
  imports: [DecimalPipe],
  template: `
    <div class="cartas" data-testid="cartas-resumen-ventas">
      <article class="carta">
        <span>Efectivo</span>
        <strong>{{ num(resumen()?.efectivo) | number: '1.0-0' }}</strong>
      </article>
      <article class="carta">
        <span>Transferencias</span>
        <strong>{{ num(resumen()?.transferencias) | number: '1.0-0' }}</strong>
      </article>
      <article class="carta">
        <span>Total de ventas</span>
        <strong>{{ num(resumen()?.cantidadVentas) | number: '1.0-0' }}</strong>
      </article>
      <article class="carta carta--total">
        <span>Total del día</span>
        <strong>{{ num(resumen()?.total) | number: '1.0-0' }}</strong>
      </article>
    </div>
  `,
  styles: [
    `
      .cartas {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 0.85rem;
        margin-bottom: 1.15rem;
      }
      .carta {
        background: var(--paper);
        border: 1px solid var(--line);
        border-radius: 12px;
        padding: 0.95rem 1.05rem;
        display: grid;
        gap: 0.3rem;
        align-content: start;
        box-shadow: 0 8px 22px rgba(26, 12, 9, 0.035);
      }
      .carta span {
        font-size: 0.78rem;
        color: var(--muted);
        font-weight: 600;
        letter-spacing: 0.03em;
        text-transform: uppercase;
      }
      .carta strong {
        font-family: 'Fraunces', serif;
        font-size: 1.45rem;
        font-weight: 500;
        line-height: 1.15;
        font-variant-numeric: tabular-nums;
      }
      .carta--total strong {
        color: #8b1e18;
      }
      @media (max-width: 960px) {
        .cartas {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }
      @media (max-width: 520px) {
        .cartas {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class CartasResumenVentasComponent {
  readonly resumen = input<ResumenVentasDia | null>(null);

  num(v: string | number | null | undefined): number {
    const n = Number(v ?? 0);
    return Number.isFinite(n) ? n : 0;
  }
}
