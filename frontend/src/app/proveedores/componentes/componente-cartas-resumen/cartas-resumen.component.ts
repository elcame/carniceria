import { CurrencyPipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { ResumenEntradas } from '../../../inventario/models/entrada';

@Component({
  selector: 'app-cartas-resumen',
  standalone: true,
  imports: [CurrencyPipe],
  template: `
    <div class="cartas">
      <article class="carta carta--total">
        <span>Inversión total</span>
        @if (resumen(); as r) {
          <strong>{{ r.inversionTotal | currency: 'COP' : 'symbol-narrow' : '1.0-0' }}</strong>
        } @else {
          <strong class="sin-datos">Sin datos</strong>
        }
      </article>

      <article class="carta">
        <span>Más por cantidad</span>
        @if (resumen()?.topCantidad; as top) {
          <strong class="nombre">{{ top.productoNombre }}</strong>
          <p>{{ textoCantidad(top.cantidad) }} · {{ top.monto | currency: 'COP' : 'symbol-narrow' : '1.0-0' }}</p>
        } @else {
          <strong class="sin-datos">Sin datos</strong>
        }
      </article>

      <article class="carta">
        <span>Más por plata</span>
        @if (resumen()?.topMonto; as top) {
          <strong class="nombre">{{ top.productoNombre }}</strong>
          <p>{{ textoCantidad(top.cantidad) }} · {{ top.monto | currency: 'COP' : 'symbol-narrow' : '1.0-0' }}</p>
        } @else {
          <strong class="sin-datos">Sin datos</strong>
        }
      </article>

      <article class="carta">
        <span>Proveedor top</span>
        @if (resumen()?.topProveedor; as top) {
          <strong class="nombre">{{ top.proveedorNombre }}</strong>
          <p>{{ top.monto | currency: 'COP' : 'symbol-narrow' : '1.0-0' }}</p>
        } @else {
          <strong class="sin-datos">Sin datos</strong>
        }
      </article>
    </div>
  `,
  styles: [
    `
      .cartas {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 0.85rem;
        margin-bottom: 1.1rem;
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
      .carta--total strong:not(.sin-datos) {
        color: #8b1e18;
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
      }
      .carta strong.nombre {
        font-size: 1.2rem;
      }
      .carta p {
        margin: 0;
        color: #5a4338;
        font-size: 0.92rem;
      }
      .sin-datos {
        color: var(--muted);
        font-size: 1.15rem;
        font-weight: 500;
      }
      @media (max-width: 960px) {
        .cartas {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }
      @media (max-width: 640px) {
        .cartas {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class CartasResumenComponent {
  readonly resumen = input<ResumenEntradas | null>(null);

  textoCantidad(valor: string | number): string {
    const n = typeof valor === 'number' ? valor : Number(valor);
    if (!Number.isFinite(n)) return String(valor);
    return new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 }).format(n);
  }
}
