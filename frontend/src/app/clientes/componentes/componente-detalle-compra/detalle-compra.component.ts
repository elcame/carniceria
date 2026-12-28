import { DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { ApiService } from '../../../nucleo/api.service';
import { descargarFactura } from '../../factura/descargar-factura';
import { FacturaCompra } from '../../models/factura';

@Component({
  selector: 'app-detalle-compra',
  standalone: true,
  imports: [DecimalPipe],
  template: `
    @if (cargando()) {
      <p class="nota">Cargando la compra…</p>
    } @else if (error()) {
      <p class="aviso-error" role="alert">{{ error() }}</p>
    } @else {
      @if (factura(); as f) {
        <div class="detalle">
          <ul class="lineas">
            @for (it of f.items; track $index) {
              <li>
                <span>{{ it.nombre }}</span>
                <span class="cant">{{ numero(it.cantidad) | number: '1.0-1' }} {{ it.unidad }}</span>
                <span class="sub">{{ numero(it.subtotal) | number: '1.0-0' }}</span>
              </li>
            } @empty {
              <li class="nota">Esta compra no tiene productos.</li>
            }
          </ul>
          @if (f.pagos.length) {
            <p class="nota">
              Abonos:
              @for (p of f.pagos; track $index) {
                {{ medio(p.medio) }} {{ numero(p.monto) | number: '1.0-0' }}@if (!$last) {, }
              }
            </p>
          }
          <button type="button" class="btn-fila" (click)="bajar()">Descargar factura</button>
        </div>
      }
    }
  `,
  styles: [
    `
      .detalle {
        display: grid;
        gap: 0.55rem;
        padding: 0.35rem 0.2rem 0.15rem;
      }
      .lineas {
        list-style: none;
        margin: 0;
        padding: 0;
        display: grid;
        gap: 0.25rem;
      }
      .lineas li {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto auto;
        gap: 0.75rem;
        align-items: baseline;
      }
      .cant,
      .sub,
      .nota {
        color: var(--muted);
        font-size: 0.88rem;
      }
      .sub {
        font-variant-numeric: tabular-nums;
        color: var(--ink);
        font-weight: 650;
      }
      .aviso-error {
        margin: 0;
        color: #8b1e18;
        font-weight: 600;
      }
      .btn-fila {
        justify-self: start;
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
      .btn-fila:hover {
        border-color: var(--accent);
        color: var(--accent);
      }
    `,
  ],
})
export class DetalleCompraComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly ventaId = input.required<string>();
  factura = signal<FacturaCompra | null>(null);
  cargando = signal(true);
  error = signal('');

  ngOnInit() {
    this.api.get<FacturaCompra>(`/api/recibos/${this.ventaId()}`).subscribe({
      next: (f) => {
        this.factura.set({ ...f, items: f.items ?? [], pagos: f.pagos ?? [] });
        this.cargando.set(false);
      },
      error: (e) => {
        this.cargando.set(false);
        this.error.set(e?.error?.error ?? 'No se pudo abrir la compra');
      },
    });
  }

  bajar() {
    const f = this.factura();
    if (f) descargarFactura(f);
  }

  numero(valor: string | number | null | undefined) {
    const n = Number(valor ?? 0);
    return Number.isFinite(n) ? n : 0;
  }

  medio(valor: string) {
    if (valor === 'nequi') return 'Nequi';
    if (valor === 'transferencia') return 'Transferencia';
    return 'Efectivo';
  }
}
