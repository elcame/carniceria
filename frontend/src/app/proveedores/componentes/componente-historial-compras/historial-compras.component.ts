import { CurrencyPipe } from '@angular/common';
import { Component, effect, inject, input, signal } from '@angular/core';
import { Entrada } from '../../../inventario/models/entrada';
import { ApiService } from '../../../nucleo/api.service';

@Component({
  selector: 'app-historial-compras',
  standalone: true,
  imports: [CurrencyPipe],
  template: `
    <div class="historial">
      <p class="historial__titulo">Compras del mes</p>
      @if (cargando()) {
        <p class="historial__estado">Cargando…</p>
      } @else if (error()) {
        <p class="historial__estado historial__estado--error" role="alert">{{ error() }}</p>
      } @else if (entradas().length === 0) {
        <p class="historial__estado">Sin compras en este mes</p>
      } @else {
        <div class="historial__tabla">
          <table>
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Producto</th>
                <th>Cantidad</th>
                <th>Costo unitario</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              @for (e of entradas(); track e.id) {
                <tr>
                  <td>{{ textoFecha(e.creadaEn) }}</td>
                  <td class="producto">{{ e.productoNombre }}</td>
                  <td>{{ textoCantidad(e.cantidad) }}</td>
                  <td>{{ e.costoUnitario | currency: 'COP' : 'symbol-narrow' : '1.0-0' }}</td>
                  <td class="total">{{ e.monto | currency: 'COP' : 'symbol-narrow' : '1.0-0' }}</td>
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
      .historial {
        margin: 0.15rem 0 0.35rem;
        padding: 0.75rem 0.85rem 0.85rem;
        background: rgba(247, 241, 232, 0.72);
        border: 1px solid var(--line);
        border-radius: 12px;
      }
      .historial__titulo {
        margin: 0 0 0.55rem;
        font-size: 0.78rem;
        font-weight: 600;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: var(--muted);
      }
      .historial__estado {
        margin: 0;
        color: var(--muted);
        font-size: 0.92rem;
      }
      .historial__estado--error {
        color: #8b1e18;
        font-weight: 600;
      }
      .historial__tabla {
        overflow-x: auto;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        background: transparent;
      }
      th {
        font-size: 0.72rem;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: var(--muted);
        font-weight: 600;
        border-bottom: 1px solid var(--line);
        padding: 0.4rem 0.45rem;
        text-align: left;
      }
      td {
        padding: 0.55rem 0.45rem;
        border-bottom: 1px solid rgba(217, 203, 189, 0.7);
        vertical-align: middle;
        font-size: 0.92rem;
      }
      tr:last-child td {
        border-bottom: 0;
      }
      .producto {
        font-weight: 600;
      }
      .total {
        font-weight: 600;
        color: #8b1e18;
      }
    `,
  ],
})
export class HistorialComprasComponent {
  private readonly api = inject(ApiService);

  readonly proveedorId = input.required<string>();
  /** Año del periodo. El query a la API usa la clave Unicode `año`. */
  readonly anio = input.required<number>();
  readonly mes = input.required<number>();

  readonly entradas = signal<Entrada[]>([]);
  readonly cargando = signal(true);
  readonly error = signal('');

  constructor() {
    effect((onCleanup) => {
      const id = this.proveedorId();
      const anio = Number(this.anio());
      const mes = Number(this.mes());
      if (!id || !Number.isFinite(anio) || !Number.isFinite(mes)) {
        this.entradas.set([]);
        this.cargando.set(false);
        return;
      }

      const q = new URLSearchParams();
      q.set('proveedorId', id);
      q.set('año', String(anio));
      q.set('mes', String(mes));

      this.cargando.set(true);
      this.error.set('');
      const sub = this.api.get<Entrada[]>(`/api/entradas?${q}`).subscribe({
        next: (lista) => {
          this.entradas.set(lista ?? []);
          this.cargando.set(false);
        },
        error: () => {
          this.entradas.set([]);
          this.error.set('No se pudo cargar el historial.');
          this.cargando.set(false);
        },
      });
      onCleanup(() => sub.unsubscribe());
    });
  }

  textoFecha(valor: string): string {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor ?? '');
    if (!m) return valor || '—';
    const fecha = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }).format(fecha);
  }

  textoCantidad(valor: string | number): string {
    const n = typeof valor === 'number' ? valor : Number(valor);
    if (!Number.isFinite(n)) return String(valor ?? '—');
    return new Intl.NumberFormat('es-CO', { maximumFractionDigits: 3 }).format(n);
  }
}
