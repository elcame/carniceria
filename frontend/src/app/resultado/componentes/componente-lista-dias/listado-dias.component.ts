import { DecimalPipe } from '@angular/common';
import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { ApiService } from '../../../nucleo/api.service';
import { DetalleDiaComponent } from '../componente-detalle-dia/detalle-dia.component';
import { DiaVenta, VentaDia } from '../../models/resultado';

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

@Component({
  selector: 'app-listado-dias',
  standalone: true,
  imports: [DecimalPipe, DetalleDiaComponent],
  template: `
    <div class="listado" data-tour="lista-dias">
      <div class="listado__cabecera">
        <h2>Ventas por día</h2>
        <span class="listado__conteo">{{ dias().length }} días</span>
      </div>

      @if (dias().length === 0) {
        <div class="vacio">
          <p class="vacio__titulo">Sin días en este periodo</p>
          <p>Elija un desde y un hasta, y pulse <strong>Ver periodo</strong>.</p>
        </div>
      } @else {
        <div class="tabla-wrap">
          <table>
            <thead>
              <tr>
                <th>Día</th>
                <th class="num">Ventas</th>
                <th class="num">Vendido</th>
              </tr>
            </thead>
            <tbody>
              @for (d of dias(); track d.fecha) {
                <tr [class.cero]="numero(d.total) === 0" [class.hoy]="esHoy(d.fecha)">
                  <td>
                    @if (d.cantidad > 0) {
                      <button
                        type="button"
                        class="desplegar"
                        [attr.aria-expanded]="abierto() === d.fecha"
                        [attr.aria-label]="'Ver lo vendido el ' + etiqueta(d.fecha)"
                        (click)="alternar(d.fecha)"
                      >
                        <span class="flecha" [class.abierta]="abierto() === d.fecha" aria-hidden="true">▸</span>
                        {{ etiqueta(d.fecha) }}
                      </button>
                    } @else {
                      {{ etiqueta(d.fecha) }}
                    }
                    @if (esHoy(d.fecha)) {
                      <span class="hoy-marca">Hoy</span>
                    }
                  </td>
                  <td class="num">{{ d.cantidad }}</td>
                  <td class="num vendido">{{ d.total | number: '1.0-0' }}</td>
                </tr>
                @if (abierto() === d.fecha) {
                  <tr class="detalle">
                    <td colspan="3">
                      @if (cargando() === d.fecha) {
                        <p class="estado">Cargando lo vendido…</p>
                      } @else if (errorDia() && !tieneDetalle(d.fecha)) {
                        <p class="estado error" role="alert">{{ errorDia() }}</p>
                      } @else {
                        <app-detalle-dia [ventas]="detalleDe(d.fecha)" />
                      }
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
        margin-bottom: 1.15rem;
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
      .vendido {
        font-weight: 700;
      }
      tr.cero td {
        color: var(--muted);
      }
      tr.hoy td {
        background: rgba(139, 30, 24, 0.06);
      }
      .hoy-marca {
        display: inline-flex;
        margin-left: 0.45rem;
        padding: 0.05rem 0.4rem;
        border-radius: 999px;
        background: rgba(139, 30, 24, 0.12);
        color: #8b1e18;
        font-size: 0.72rem;
        font-weight: 700;
        letter-spacing: 0.03em;
        text-transform: uppercase;
        vertical-align: middle;
      }
      .desplegar {
        border: 0;
        background: none;
        font: inherit;
        font-weight: 650;
        color: inherit;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        padding: 0;
      }
      .desplegar:focus-visible {
        outline: 2px solid var(--accent);
        outline-offset: 3px;
        border-radius: 4px;
      }
      .flecha {
        display: inline-block;
        width: 0.8rem;
        transition: transform 0.15s ease;
      }
      .flecha.abierta {
        transform: rotate(90deg);
      }
      tr.detalle td {
        background: rgba(247, 241, 232, 0.65);
        padding-top: 0.35rem;
        padding-bottom: 0.9rem;
      }
      .estado {
        margin: 0.2rem 0;
        color: var(--muted);
      }
      .estado.error {
        color: #8b1e18;
        font-weight: 650;
      }
    `,
  ],
})
export class ListadoDiasComponent {
  private readonly api = inject(ApiService);
  readonly dias = input<DiaVenta[]>([]);
  readonly sucursalId = input('');
  abierto = signal<string | null>(null);
  cargando = signal<string | null>(null);
  errorDia = signal('');
  private readonly detalles = signal<Record<string, VentaDia[]>>({});

  constructor() {
    effect(() => {
      this.sucursalId();
      this.dias();
      untracked(() => {
        this.abierto.set(null);
        this.detalles.set({});
        this.errorDia.set('');
      });
    });
  }

  detalleDe(fecha: string) {
    return this.detalles()[fecha] ?? [];
  }

  tieneDetalle(fecha: string) {
    return this.detalles()[fecha] !== undefined;
  }

  alternar(fecha: string) {
    if (this.abierto() === fecha) {
      this.abierto.set(null);
      return;
    }
    this.abierto.set(fecha);
    this.errorDia.set('');
    if (this.detalles()[fecha]) return;
    this.cargando.set(fecha);
    const params = new URLSearchParams();
    if (this.sucursalId()) params.set('sucursalId', this.sucursalId());
    const consulta = params.toString();
    this.api.get<{ ventas: VentaDia[] }>(`/api/resultado/dias/${fecha}${consulta ? '?' + consulta : ''}`).subscribe({
      next: (r) => {
        this.detalles.update((actual) => ({ ...actual, [fecha]: r?.ventas ?? [] }));
        this.cargando.set(null);
      },
      error: (e) => {
        this.cargando.set(null);
        this.errorDia.set(e?.error?.error ?? 'No se pudo ver lo vendido ese día');
      },
    });
  }

  numero(valor: string | number) {
    const n = Number(valor);
    return Number.isFinite(n) ? n : 0;
  }

  esHoy(fecha: string) {
    const hoy = new Date();
    const mes = String(hoy.getMonth() + 1).padStart(2, '0');
    const dia = String(hoy.getDate()).padStart(2, '0');
    return fecha === `${hoy.getFullYear()}-${mes}-${dia}`;
  }

  etiqueta(fecha: string) {
    const partes = fecha.split('-').map((n) => Number(n));
    if (partes.length !== 3 || partes.some((n) => !Number.isFinite(n))) return fecha;
    const date = new Date(partes[0], partes[1] - 1, partes[2]);
    const nombre = DIAS[date.getDay()] ?? '';
    const titulo = nombre ? nombre.charAt(0).toUpperCase() + nombre.slice(1) : '';
    return `${titulo} ${partes[2]} ${MESES[partes[1] - 1] ?? ''}`.trim();
  }
}
